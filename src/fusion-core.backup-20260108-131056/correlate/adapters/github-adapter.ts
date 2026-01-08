/**
 * GitHub Stream Adapter
 *
 * Converts GitHub activity into unified StreamSignals
 * Handles: commits, PRs, issues, reviews, comments
 */

import { StreamAdapter, StreamSignal, StreamHealth, ExtractedEntity } from '../types.js';
import { Octokit } from '@octokit/rest';
import crypto from 'crypto';

export interface GitHubConfig {
  token: string;
  repos: Array<{ owner: string; repo: string }>;
  include_events?: Array<'push' | 'pull_request' | 'issues' | 'issue_comment' | 'pull_request_review'>;
}

export class GitHubAdapter implements StreamAdapter {
  readonly source = 'github' as const;
  private octokit: Octokit;
  private config: GitHubConfig;
  private _isHealthy = false;
  private lastFetch?: Date;
  private errorCount = 0;

  constructor(config: GitHubConfig) {
    this.config = config;
    this.octokit = new Octokit({ auth: config.token });
  }

  get isHealthy(): boolean {
    return this._isHealthy;
  }

  async initialize(): Promise<void> {
    try {
      // Test authentication
      await this.octokit.rest.users.getAuthenticated();
      this._isHealthy = true;
      console.log('[GitHubAdapter] Initialized successfully');
    } catch (error) {
      this._isHealthy = false;
      this.errorCount++;
      console.error('[GitHubAdapter] Initialization failed:', error);
      throw error;
    }
  }

  async fetchSignals(since?: Date, limit = 50): Promise<StreamSignal[]> {
    try {
      const signals: StreamSignal[] = [];

      for (const { owner, repo } of this.config.repos) {
        // Fetch commits
        if (!this.config.include_events || this.config.include_events.includes('push')) {
          const commits = await this.fetchCommits(owner, repo, since);
          signals.push(...commits);
        }

        // Fetch pull requests
        if (!this.config.include_events || this.config.include_events.includes('pull_request')) {
          const prs = await this.fetchPullRequests(owner, repo, since);
          signals.push(...prs);
        }

        // Fetch issues
        if (!this.config.include_events || this.config.include_events.includes('issues')) {
          const issues = await this.fetchIssues(owner, repo, since);
          signals.push(...issues);
        }

        if (signals.length >= limit) {
          break;
        }
      }

      // Sort by timestamp and limit
      signals.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      const limited = signals.slice(0, limit);

      this.lastFetch = new Date();
      this.errorCount = 0;
      this._isHealthy = true;

      return limited;
    } catch (error) {
      this.errorCount++;
      this._isHealthy = false;
      console.error('[GitHubAdapter] Failed to fetch signals:', error);
      throw error;
    }
  }

  async getHealth(): Promise<StreamHealth> {
    return {
      source: this.source,
      status: this._isHealthy ? 'healthy' : 'down',
      lastSuccessfulFetch: this.lastFetch,
      errorCount: this.errorCount,
      message: this._isHealthy
        ? `Monitoring ${this.config.repos.length} repositories`
        : 'Failed to connect to GitHub API'
    };
  }

  async cleanup(): Promise<void> {
    console.log('[GitHubAdapter] Cleanup complete');
  }

  // === Private Helpers ===

  private async fetchCommits(owner: string, repo: string, since?: Date): Promise<StreamSignal[]> {
    try {
      const response = await this.octokit.rest.repos.listCommits({
        owner,
        repo,
        since: since?.toISOString(),
        per_page: 20
      });

      return response.data.map(commit => this.convertCommitToSignal(commit, owner, repo));
    } catch (error) {
      console.error(`[GitHubAdapter] Failed to fetch commits for ${owner}/${repo}:`, error);
      return [];
    }
  }

  private async fetchPullRequests(owner: string, repo: string, since?: Date): Promise<StreamSignal[]> {
    try {
      const response = await this.octokit.rest.pulls.list({
        owner,
        repo,
        state: 'all',
        sort: 'updated',
        direction: 'desc',
        per_page: 20
      });

      let prs = response.data;

      if (since) {
        prs = prs.filter(pr => new Date(pr.updated_at) >= since);
      }

      return prs.map(pr => this.convertPullRequestToSignal(pr, owner, repo));
    } catch (error) {
      console.error(`[GitHubAdapter] Failed to fetch PRs for ${owner}/${repo}:`, error);
      return [];
    }
  }

  private async fetchIssues(owner: string, repo: string, since?: Date): Promise<StreamSignal[]> {
    try {
      const response = await this.octokit.rest.issues.listForRepo({
        owner,
        repo,
        state: 'all',
        sort: 'updated',
        direction: 'desc',
        per_page: 20,
        since: since?.toISOString()
      });

      // Filter out pull requests (they show up in issues API)
      const issues = response.data.filter(issue => !issue.pull_request);

      return issues.map(issue => this.convertIssueToSignal(issue, owner, repo));
    } catch (error) {
      console.error(`[GitHubAdapter] Failed to fetch issues for ${owner}/${repo}:`, error);
      return [];
    }
  }

  private convertCommitToSignal(commit: any, owner: string, repo: string): StreamSignal {
    const timestamp = new Date(commit.commit.author.date);
    const message = commit.commit.message;
    const author = commit.commit.author.name;

    const entities = this.extractEntities(message, author, 'commit');
    const keywords = this.extractKeywords(message);

    return {
      id: this.generateSignalId('commit', commit.sha),
      timestamp,
      source: this.source,
      metadata: {
        source: this.source,
        sourceId: commit.sha,
        confidence: 1.0,
        processing_version: '1.0.0',
        raw_payload: commit
      },
      content: {
        text: message,
        entities,
        keywords,
        sentiment: 'neutral'
      },
      context: {
        participants: [author],
        location: `${owner}/${repo}`,
        artifacts: commit.files?.map((f: any) => f.filename) || []
      },
      temporal: {
        timezone: 'UTC'
      },
      correlation_hints: {
        project_markers: [repo],
        thread_markers: [commit.sha.substring(0, 7)]
      }
    };
  }

  private convertPullRequestToSignal(pr: any, owner: string, repo: string): StreamSignal {
    const timestamp = new Date(pr.updated_at);
    const text = `${pr.title}\n${pr.body || ''}`;
    const author = pr.user.login;

    const entities = this.extractEntities(text, author, 'pull_request');
    const keywords = this.extractKeywords(text);

    return {
      id: this.generateSignalId('pr', pr.id.toString()),
      timestamp,
      source: this.source,
      metadata: {
        source: this.source,
        sourceId: `pr-${pr.number}`,
        confidence: 1.0,
        processing_version: '1.0.0',
        raw_payload: pr
      },
      content: {
        text,
        entities,
        keywords,
        sentiment: pr.state === 'closed' && pr.merged ? 'positive' : 'neutral'
      },
      context: {
        participants: [author, ...(pr.assignees?.map((a: any) => a.login) || [])],
        location: `${owner}/${repo}`,
        artifacts: [`PR #${pr.number}`]
      },
      temporal: {
        start_time: new Date(pr.created_at),
        end_time: pr.closed_at ? new Date(pr.closed_at) : undefined,
        timezone: 'UTC'
      },
      correlation_hints: {
        project_markers: [repo],
        thread_markers: [`PR-${pr.number}`, pr.head.ref]
      }
    };
  }

  private convertIssueToSignal(issue: any, owner: string, repo: string): StreamSignal {
    const timestamp = new Date(issue.updated_at);
    const text = `${issue.title}\n${issue.body || ''}`;
    const author = issue.user.login;

    const entities = this.extractEntities(text, author, 'issue');
    const keywords = this.extractKeywords(text);

    return {
      id: this.generateSignalId('issue', issue.id.toString()),
      timestamp,
      source: this.source,
      metadata: {
        source: this.source,
        sourceId: `issue-${issue.number}`,
        confidence: 1.0,
        processing_version: '1.0.0',
        raw_payload: issue
      },
      content: {
        text,
        entities,
        keywords,
        sentiment: issue.state === 'closed' ? 'positive' : 'neutral'
      },
      context: {
        participants: [author, ...(issue.assignees?.map((a: any) => a.login) || [])],
        location: `${owner}/${repo}`,
        artifacts: [`Issue #${issue.number}`]
      },
      temporal: {
        start_time: new Date(issue.created_at),
        end_time: issue.closed_at ? new Date(issue.closed_at) : undefined,
        timezone: 'UTC'
      },
      correlation_hints: {
        project_markers: [repo],
        thread_markers: [`Issue-${issue.number}`]
      }
    };
  }

  private extractEntities(text: string, author: string, type: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // Add author
    entities.push({
      type: 'person',
      value: author,
      confidence: 1.0,
      context: type
    });

    // Extract file references
    const filePattern = /`([^`]+\.\w+)`/g;
    let match;
    while ((match = filePattern.exec(text)) !== null) {
      entities.push({
        type: 'file',
        value: match[1],
        confidence: 0.8,
        context: type
      });
    }

    // Extract issue/PR references
    const refPattern = /#(\d+)/g;
    while ((match = refPattern.exec(text)) !== null) {
      entities.push({
        type: 'url',
        value: `#${match[1]}`,
        confidence: 0.9,
        context: 'github_reference'
      });
    }

    // Extract project names
    const projectPattern = /\b(sunlink|voicelens|eesystem|forge|ubiquity|prompted)\b/gi;
    while ((match = projectPattern.exec(text)) !== null) {
      entities.push({
        type: 'project',
        value: match[0].toLowerCase(),
        confidence: 0.8,
        context: type
      });
    }

    return entities;
  }

  private extractKeywords(text: string): string[] {
    const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from']);

    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !stopWords.has(w));

    const freq = new Map<string, number>();
    words.forEach(w => {
      freq.set(w, (freq.get(w) || 0) + 1);
    });

    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);
  }

  private generateSignalId(type: string, id: string): string {
    return crypto.createHash('sha256')
      .update(`github-${type}-${id}`)
      .digest('hex')
      .substring(0, 16);
  }
}
