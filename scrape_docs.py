#!/usr/bin/env python3
# Uses system Python with crawl4ai installed
"""
Comprehensive documentation scraper for mcp-use.com
Crawls all documentation pages and combines them into a single markdown file.
"""

import asyncio
from crawl4ai import AsyncWebCrawler, BrowserConfig, CrawlerRunConfig
from urllib.parse import urljoin, urlparse
import re

async def scrape_all_documentation():
    """
    Scrape all pages from mcp-use.com/docs and combine into one markdown file.
    """
    start_url = "https://mcp-use.com/docs/home"
    base_domain = "mcp-use.com"
    visited_urls = set()
    all_content = []

    # Browser configuration for reliability
    browser_config = BrowserConfig(
        headless=True,
        viewport_width=1920,
        viewport_height=1080
    )

    # Crawler configuration
    crawler_config = CrawlerRunConfig(
        page_timeout=60000,  # 60 second timeout
        remove_overlay_elements=True,
        exclude_external_links=True
    )

    async def crawl_page(crawler, url, depth=0):
        """Recursively crawl documentation pages."""
        if url in visited_urls or depth > 10:  # Prevent infinite loops
            return

        # Only crawl docs pages on mcp-use.com
        parsed = urlparse(url)
        if parsed.netloc != base_domain or not parsed.path.startswith('/docs'):
            return

        print(f"{'  ' * depth}Crawling: {url}")
        visited_urls.add(url)

        try:
            result = await crawler.arun(url, config=crawler_config)

            if result.success:
                # Add page heading and content
                page_title = result.metadata.get("title", url)
                content_block = f"\n\n{'='*80}\n"
                content_block += f"# {page_title}\n"
                content_block += f"Source: {url}\n"
                content_block += f"{'='*80}\n\n"
                content_block += result.markdown
                all_content.append(content_block)

                # Find all internal docs links - check both internal links and all links
                internal_links = result.links.get("internal", [])
                all_links = internal_links

                # Filter for docs links
                docs_links = []
                for link in all_links:
                    # Convert relative URLs to absolute
                    abs_link = urljoin(url, link)
                    # Check if it's a docs page on mcp-use.com
                    if 'mcp-use.com/docs' in abs_link and abs_link not in visited_urls:
                        docs_links.append(abs_link)

                # Remove duplicates and fragments
                unique_links = list(set([
                    link.split('#')[0] for link in docs_links
                ]))

                print(f"{'  ' * depth}Found {len(unique_links)} new docs links")

                # Crawl discovered links
                for link in unique_links:
                    await crawl_page(crawler, link, depth + 1)
            else:
                print(f"{'  ' * depth}Failed to crawl: {url}")

        except Exception as e:
            print(f"{'  ' * depth}Error crawling {url}: {str(e)}")

    # Start crawling
    async with AsyncWebCrawler(config=browser_config) as crawler:
        print(f"Starting documentation crawl from: {start_url}\n")
        await crawl_page(crawler, start_url)

    # Combine all content
    print(f"\n\nCrawled {len(visited_urls)} pages")
    print("Combining content into single file...")

    combined_content = f"""# MCP-USE Documentation
Complete documentation scraped from https://mcp-use.com/docs

Crawled {len(visited_urls)} pages

---

"""
    combined_content += "\n".join(all_content)

    # Save to file
    output_file = "mcp-use-docs-complete.md"
    with open(output_file, "w", encoding="utf-8") as f:
        f.write(combined_content)

    print(f"\n✓ Documentation saved to: {output_file}")
    print(f"✓ Total pages: {len(visited_urls)}")
    print(f"✓ Total size: {len(combined_content):,} characters")
    print(f"\nPages crawled:")
    for url in sorted(visited_urls):
        print(f"  - {url}")

if __name__ == "__main__":
    asyncio.run(scrape_all_documentation())
