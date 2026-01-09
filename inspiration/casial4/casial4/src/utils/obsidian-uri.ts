/**
 * Obsidian URI Builder
 * Utilities for creating properly encoded Obsidian URIs
 */

export class ObsidianUriBuilder {
  constructor(private vaultName: string) {}

  /**
   * Encode a value for use in URI parameters
   */
  private encode(value: string): string {
    return encodeURIComponent(value);
  }

  /**
   * Open a note in Obsidian
   * @param file Path to the file within the vault
   * @param heading Optional heading to navigate to
   * @param block Optional block reference to navigate to
   */
  open(file: string, heading?: string, block?: string): string {
    let uri = `obsidian://open?vault=${this.encode(this.vaultName)}`;
    
    // Remove .md extension if present
    const filePath = file.endsWith('.md') ? file.slice(0, -3) : file;
    uri += `&file=${this.encode(filePath)}`;
    
    // Add heading or block reference
    if (heading) {
      uri += `#${this.encode(heading)}`;
    } else if (block) {
      uri += `#^${this.encode(block)}`;
    }
    
    return uri;
  }

  /**
   * Create a new note in Obsidian
   * @param name Name of the note to create
   * @param content Content of the note
   * @param path Optional path within the vault
   * @param silent Don't open the note after creation
   */
  create(options: {
    name?: string;
    content: string;
    path?: string;
    silent?: boolean;
    append?: boolean;
    overwrite?: boolean;
  }): string {
    let uri = `obsidian://new?vault=${this.encode(this.vaultName)}`;
    
    if (options.path) {
      uri += `&file=${this.encode(options.path)}`;
    } else if (options.name) {
      uri += `&name=${this.encode(options.name)}`;
    }
    
    uri += `&content=${this.encode(options.content)}`;
    
    if (options.silent) {
      uri += '&silent=true';
    }
    
    if (options.append) {
      uri += '&append=true';
    }
    
    if (options.overwrite && !options.append) {
      uri += '&overwrite=true';
    }
    
    return uri;
  }

  /**
   * Open or create daily note
   * @param append Content to append to daily note
   */
  daily(append?: string): string {
    let uri = `obsidian://daily?vault=${this.encode(this.vaultName)}`;
    
    if (append) {
      uri += `&content=${this.encode(append)}`;
      uri += '&append=true';
    }
    
    return uri;
  }

  /**
   * Open search in Obsidian
   * @param query Search query
   */
  search(query: string): string {
    return `obsidian://search?vault=${this.encode(this.vaultName)}&query=${this.encode(query)}`;
  }

  /**
   * Create a URI with x-callback-url for getting current context
   * @param successUrl URL to call on success
   * @param errorUrl URL to call on error
   */
  hookGetAddress(successUrl?: string, errorUrl?: string): string {
    let uri = `obsidian://hook-get-address?vault=${this.encode(this.vaultName)}`;
    
    if (successUrl) {
      uri += `&x-success=${this.encode(successUrl)}`;
    }
    
    if (errorUrl) {
      uri += `&x-error=${this.encode(errorUrl)}`;
    }
    
    return uri;
  }

  /**
   * Create a clickable Markdown link
   * @param uri Obsidian URI
   * @param text Display text for the link
   */
  static createMarkdownLink(uri: string, text: string): string {
    return `[${text}](${uri})`;
  }
}

/**
 * Extract vault path components from a full file path
 */
export function extractVaultPath(fullPath: string, vaultPath: string): string {
  if (!fullPath.startsWith(vaultPath)) {
    throw new Error(`File path ${fullPath} is not within vault ${vaultPath}`);
  }
  
  // Remove vault path and leading slash
  let relativePath = fullPath.substring(vaultPath.length);
  if (relativePath.startsWith('/')) {
    relativePath = relativePath.substring(1);
  }
  
  return relativePath;
}