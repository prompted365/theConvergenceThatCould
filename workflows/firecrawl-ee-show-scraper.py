#!/usr/bin/env python3
"""
Firecrawl Web Presence Mapper for Everything's Energy Show
Comprehensive extraction workflow for Michael Scalar's podcast ecosystem
"""

import json
import os
import sys
from datetime import datetime
from pathlib import Path
from typing import List, Optional, Dict, Any

from firecrawl import FirecrawlApp
from pydantic import BaseModel, Field


class HostInformation(BaseModel):
    """Host details and social presence"""
    name: str
    title: Optional[str] = None
    bio: Optional[str] = None
    social_media: Dict[str, str] = Field(default_factory=dict, description="Platform -> URL mapping")
    website: Optional[str] = None
    email: Optional[str] = None


class GuestProfile(BaseModel):
    """Guest information with extended social presence"""
    name: str
    episode_number: Optional[int] = None
    bio: Optional[str] = None
    social_media: Dict[str, str] = Field(default_factory=dict, description="Platform -> URL mapping")
    website: Optional[str] = None
    other_appearances: List[str] = Field(default_factory=list, description="URLs of other podcast/platform appearances")
    topics_expertise: List[str] = Field(default_factory=list)


class Episode(BaseModel):
    """Episode metadata with guest information"""
    episode_number: int
    title: str
    summary: Optional[str] = None
    guest: Optional[GuestProfile] = None
    key_topics: List[str] = Field(default_factory=list)
    keywords: List[str] = Field(default_factory=list)
    published_date: Optional[str] = None
    duration: Optional[str] = None
    episode_url: Optional[str] = None
    audio_url: Optional[str] = None


class SEOAnalysis(BaseModel):
    """Technical SEO and performance metrics"""
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    page_load_time: Optional[str] = None
    mobile_friendly: Optional[bool] = None
    schema_markup: Optional[bool] = None
    heading_structure: Dict[str, List[str]] = Field(default_factory=dict)
    internal_links_count: Optional[int] = None
    external_links_count: Optional[int] = None
    image_optimization: Optional[str] = None
    recommendations: List[str] = Field(default_factory=list)


class TelosAnalysis(BaseModel):
    """Analysis of site's core purpose and mission presentation"""
    mission_statement: Optional[str] = None
    value_proposition: Optional[str] = None
    clarity_score: Optional[str] = None
    messaging_consistency: Optional[str] = None
    call_to_action: List[str] = Field(default_factory=list)
    brand_elements: Dict[str, Any] = Field(default_factory=dict)
    content_themes: List[str] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)


class PodcastPlatform(BaseModel):
    """Podcast hosting and distribution platforms"""
    platform_name: str
    url: Optional[str] = None
    rss_feed: Optional[str] = None
    subscriber_count: Optional[str] = None
    last_updated: Optional[str] = None


class ExtractSchema(BaseModel):
    """Complete web presence extraction schema"""
    host_information: HostInformation
    episodes: List[Episode] = Field(..., description="List of all episodes found")
    site_analysis_ee_show: Dict[str, Any] = Field(
        default_factory=dict,
        description="Technical analysis including SEO and telos"
    )
    seo_analysis: Optional[SEOAnalysis] = None
    telos_analysis: Optional[TelosAnalysis] = None
    podcast_hosting_platforms: Optional[List[PodcastPlatform]] = Field(default_factory=list)
    eesystem_connection: Optional[Dict[str, Any]] = Field(
        default_factory=dict,
        description="Relationship and cross-references with eesystem.com"
    )
    extraction_metadata: Dict[str, Any] = Field(default_factory=dict)


class FirecrawlWorkflow:
    """Orchestrates the Firecrawl extraction workflow"""
    
    def __init__(self, api_key: Optional[str] = None, output_dir: str = "data/firecrawl-results"):
        """
        Initialize the workflow
        
        Args:
            api_key: Firecrawl API key (defaults to FIRECRAWL_API_KEY env var)
            output_dir: Directory to save results
        """
        self.api_key = api_key or os.getenv("FIRECRAWL_API_KEY")
        if not self.api_key:
            raise ValueError("FIRECRAWL_API_KEY must be set in environment or passed as parameter")
        
        self.app = FirecrawlApp(api_key=self.api_key)
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
        self.target_urls = [
            "https://ee.show/",
            "https://www.eesystem.com/"
        ]
        
    def create_extraction_prompt(self) -> str:
        """Generate the comprehensive extraction prompt"""
        return """
Extract a comprehensive web presence map for Michael Scalar's 'Everything's Energy Show'. 

CRITICAL REQUIREMENTS:
1. MAP ALL EPISODES: Extract complete information for all 20 episodes including:
   - Episode number, title, and summary
   - Key topics and keywords for each episode
   - Guest information (name, bio, expertise areas)
   - Published date and duration if available
   - Episode and audio URLs

2. GUEST SOCIAL PRESENCE: For each guest, research and find:
   - All social media profiles (Twitter/X, LinkedIn, Instagram, Facebook, YouTube, etc.)
   - Personal websites and blogs
   - Appearances on other podcasts/platforms related to energy, healing, wellness
   - Professional credentials and expertise areas
   
3. HOST INFORMATION: Extract Michael Scalar's:
   - Full bio and background
   - Social media presence across all platforms
   - Contact information
   - Connection to EESystem technology

4. TECHNICAL SEO ANALYSIS for ee.show:
   - Meta tags (title, description)
   - Page structure and heading hierarchy
   - Schema markup presence
   - Mobile responsiveness
   - Page load performance
   - Image optimization
   - Internal/external linking structure
   - Specific recommendations for improvement

5. TELOS ANALYSIS (Core Purpose):
   - Identify the site's mission statement and value proposition
   - Evaluate how clearly the core purpose is communicated
   - Assess messaging consistency across pages
   - Identify calls-to-action and conversion points
   - Analyze brand elements and visual identity
   - Evaluate content themes and topics
   - Provide recommendations for clearer mission presentation

6. PODCAST HOSTING PLATFORMS:
   - Identify all platforms where the podcast is distributed
   - Extract RSS feed URLs
   - Find platform-specific statistics if available

7. EESYSTEM CONNECTION:
   - Map relationships between ee.show and eesystem.com
   - Identify cross-references and shared content
   - Analyze how the podcast supports the broader EESystem mission

Target URLs: https://ee.show/, https://www.eesystem.com/

Prioritize accuracy and completeness. If information is not found, explicitly note it as missing rather than guessing.
"""

    def run_extraction(self, model: str = "spark-1-mini") -> ExtractSchema:
        """
        Execute the Firecrawl agent extraction
        
        Args:
            model: Model to use for extraction (default: spark-1-mini)
            
        Returns:
            ExtractSchema with all extracted data
        """
        print(f"🚀 Starting Firecrawl extraction with model: {model}")
        print(f"📍 Target URLs: {', '.join(self.target_urls)}")
        print("⏳ This may take several minutes...\n")
        
        try:
            result = self.app.agent(
                schema=ExtractSchema,
                prompt=self.create_extraction_prompt(),
                model=model,
            )
            
            print("✅ Extraction completed successfully!")
            return result
            
        except Exception as e:
            print(f"❌ Extraction failed: {str(e)}")
            raise
    
    def save_results(self, result: ExtractSchema, format: str = "json") -> Path:
        """
        Save extraction results to file
        
        Args:
            result: Extraction results
            format: Output format (json, pretty-json)
            
        Returns:
            Path to saved file
        """
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"ee_show_extraction_{timestamp}.json"
        filepath = self.output_dir / filename
        
        if format in ["json", "pretty-json"]:
            indent = 2 if format == "pretty-json" else None
            with open(filepath, "w", encoding="utf-8") as f:
                json.dump(result.model_dump(), f, indent=indent, ensure_ascii=False)
        
        print(f"💾 Results saved to: {filepath}")
        return filepath
    
    def generate_report(self, result: ExtractSchema) -> str:
        """
        Generate a human-readable summary report
        
        Args:
            result: Extraction results
            
        Returns:
            Formatted report string
        """
        report = []
        report.append("=" * 80)
        report.append("EVERYTHING'S ENERGY SHOW - WEB PRESENCE ANALYSIS REPORT")
        report.append("=" * 80)
        report.append("")
        
        # Host information
        report.append("HOST INFORMATION")
        report.append("-" * 80)
        host = result.host_information
        report.append(f"Name: {host.name}")
        if host.title:
            report.append(f"Title: {host.title}")
        if host.bio:
            report.append(f"Bio: {host.bio[:200]}..." if len(host.bio) > 200 else f"Bio: {host.bio}")
        if host.social_media:
            report.append(f"Social Media: {len(host.social_media)} platforms found")
        report.append("")
        
        # Episodes summary
        report.append("EPISODES")
        report.append("-" * 80)
        report.append(f"Total Episodes Found: {len(result.episodes)}")
        for ep in sorted(result.episodes, key=lambda x: x.episode_number):
            report.append(f"\nEpisode {ep.episode_number}: {ep.title}")
            if ep.guest:
                report.append(f"  Guest: {ep.guest.name}")
                if ep.guest.social_media:
                    report.append(f"  Guest Social Media: {list(ep.guest.social_media.keys())}")
            if ep.key_topics:
                report.append(f"  Topics: {', '.join(ep.key_topics[:5])}")
        report.append("")
        
        # SEO Analysis
        if result.seo_analysis:
            report.append("SEO ANALYSIS")
            report.append("-" * 80)
            seo = result.seo_analysis
            if seo.meta_title:
                report.append(f"Meta Title: {seo.meta_title}")
            if seo.recommendations:
                report.append("\nSEO Recommendations:")
                for rec in seo.recommendations:
                    report.append(f"  • {rec}")
        report.append("")
        
        # Telos Analysis
        if result.telos_analysis:
            report.append("TELOS ANALYSIS (Core Purpose)")
            report.append("-" * 80)
            telos = result.telos_analysis
            if telos.mission_statement:
                report.append(f"Mission: {telos.mission_statement}")
            if telos.clarity_score:
                report.append(f"Clarity Score: {telos.clarity_score}")
            if telos.recommendations:
                report.append("\nRecommendations:")
                for rec in telos.recommendations:
                    report.append(f"  • {rec}")
        report.append("")
        
        # Platforms
        if result.podcast_hosting_platforms:
            report.append("PODCAST PLATFORMS")
            report.append("-" * 80)
            for platform in result.podcast_hosting_platforms:
                report.append(f"  • {platform.platform_name}")
                if platform.url:
                    report.append(f"    URL: {platform.url}")
        
        report.append("")
        report.append("=" * 80)
        
        return "\n".join(report)
    
    def save_report(self, result: ExtractSchema) -> Path:
        """Save human-readable report to file"""
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"ee_show_report_{timestamp}.txt"
        filepath = self.output_dir / filename
        
        report = self.generate_report(result)
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(report)
        
        print(f"📄 Report saved to: {filepath}")
        return filepath


def main():
    """Main execution function"""
    import argparse
    
    parser = argparse.ArgumentParser(
        description="Firecrawl Web Presence Mapper for Everything's Energy Show"
    )
    parser.add_argument(
        "--api-key",
        help="Firecrawl API key (or set FIRECRAWL_API_KEY env var)",
        default=None
    )
    parser.add_argument(
        "--model",
        help="Model to use for extraction",
        default="spark-1-mini"
    )
    parser.add_argument(
        "--output-dir",
        help="Output directory for results",
        default="data/firecrawl-results"
    )
    parser.add_argument(
        "--no-report",
        help="Skip generating human-readable report",
        action="store_true"
    )
    
    args = parser.parse_args()
    
    try:
        # Initialize workflow
        workflow = FirecrawlWorkflow(
            api_key=args.api_key,
            output_dir=args.output_dir
        )
        
        # Run extraction
        result = workflow.run_extraction(model=args.model)
        
        # Save results
        json_path = workflow.save_results(result, format="pretty-json")
        print(f"✅ JSON data saved: {json_path}")
        
        # Generate and save report
        if not args.no_report:
            report_path = workflow.save_report(result)
            print(f"✅ Report saved: {report_path}")
            
            # Print report to console
            print("\n" + workflow.generate_report(result))
        
        print(f"\n🎉 Workflow completed successfully!")
        print(f"📊 Episodes extracted: {len(result.episodes)}")
        print(f"👥 Guests profiled: {sum(1 for ep in result.episodes if ep.guest)}")
        
        return 0
        
    except Exception as e:
        print(f"\n❌ Workflow failed: {str(e)}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
