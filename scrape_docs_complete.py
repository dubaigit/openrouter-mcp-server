#!/usr/bin/env python3
# Uses system Python with crawl4ai installed
"""
Complete documentation scraper for mcp-use.com
Crawls specific starting URLs and recursively explores all linked docs pages.
"""

import asyncio
from crawl4ai import AsyncWebCrawler, BrowserConfig, CrawlerRunConfig
from urllib.parse import urljoin, urlparse
import re

async def scrape_all_documentation():
    """
    Scrape all pages from mcp-use.com/docs starting from given seed URLs.
    """
    # Starting URLs provided by user
    start_urls = [
        "https://mcp-use.com/docs/inspector/index",
        "https://mcp-use.com/docs/tunneling",
        "https://mcp-use.com/docs/home/mcp101",
        "https://mcp-use.com/docs/typescript/server/creating-apps-sdk-server",
        "https://mcp-use.com/docs/python/getting-started/quickstart",
        "https://mcp-use.com/docs/typescript/getting-started/quickstart",
        "https://mcp-use.com/docs/home",  # Add home page too
    ]

    base_domain = "mcp-use.com"
    visited_urls = set()
    all_content = []

    # Browser configuration for reliability
    browser_config = BrowserConfig(
        headless=True,
        viewport_width=1920,
        viewport_height=1080
    )

    # Crawler configuration with JS execution
    crawler_config = CrawlerRunConfig(
        page_timeout=60000,  # 60 second timeout
        remove_overlay_elements=True,
        exclude_external_links=False,  # Get all links
        wait_for="css:body"  # Wait for page to load
    )

    async def crawl_page(crawler, url, depth=0):
        """Recursively crawl documentation pages."""
        if url in visited_urls or depth > 15:  # Prevent infinite loops
            return

        # Only crawl docs pages on mcp-use.com
        parsed = urlparse(url)
        if parsed.netloc != base_domain or '/docs' not in parsed.path:
            return

        print(f"{'  ' * depth}[Depth {depth}] Crawling: {url}")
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

                # Extract ALL links from the page
                all_links = []

                # Get internal links - extract href from dict if needed
                if result.links.get("internal"):
                    for link in result.links["internal"]:
                        if isinstance(link, dict) and 'href' in link:
                            href = link['href']
                            if href:
                                all_links.append(str(href))
                        elif link:  # It's a string
                            all_links.append(str(link))

                # Get external links - extract href from dict if needed
                if result.links.get("external"):
                    for link in result.links["external"]:
                        if isinstance(link, dict) and 'href' in link:
                            href = link['href']
                            if href:
                                all_links.append(str(href))
                        elif link:  # It's a string
                            all_links.append(str(link))

                # Filter for docs links
                docs_links = []
                for link in all_links:
                    try:
                        # Convert relative URLs to absolute
                        abs_link = urljoin(url, link)
                        parsed_link = urlparse(abs_link)
                    except:
                        continue  # Skip invalid URLs

                    # Check if it's a docs page on mcp-use.com
                    if (parsed_link.netloc == base_domain and
                        '/docs' in parsed_link.path and
                        abs_link not in visited_urls):
                        # Remove fragments
                        clean_link = abs_link.split('#')[0]
                        if clean_link and clean_link not in visited_urls:
                            docs_links.append(clean_link)

                # Remove duplicates
                unique_links = list(set(docs_links))

                print(f"{'  ' * depth}  → Found {len(unique_links)} new docs links")

                # Show first few links for debugging
                if unique_links and depth < 2:
                    for link in unique_links[:5]:
                        print(f"{'  ' * depth}    - {link}")
                    if len(unique_links) > 5:
                        print(f"{'  ' * depth}    ... and {len(unique_links) - 5} more")

                # Crawl discovered links
                for link in unique_links:
                    await crawl_page(crawler, link, depth + 1)
            else:
                print(f"{'  ' * depth}  ✗ Failed to crawl: {url}")

        except Exception as e:
            print(f"{'  ' * depth}  ✗ Error crawling {url}: {str(e)}")

    # Start crawling
    async with AsyncWebCrawler(config=browser_config) as crawler:
        print(f"Starting documentation crawl from {len(start_urls)} seed URLs\n")

        for start_url in start_urls:
            if start_url not in visited_urls:
                await crawl_page(crawler, start_url)
                print()  # Blank line between seed URL trees

    # Combine all content
    print(f"\n{'='*80}")
    print(f"CRAWL COMPLETE")
    print(f"{'='*80}")
    print(f"✓ Crawled {len(visited_urls)} unique pages")
    print("✓ Combining content into single file...")

    combined_content = f"""# MCP-USE Complete Documentation
Complete documentation scraped from https://mcp-use.com/docs

Total pages crawled: {len(visited_urls)}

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
