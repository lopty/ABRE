import { Helmet } from 'react-helmet-async';
import { Link, useParams, Navigate } from 'react-router-dom';
import { ArrowLeft, Clock, User, Calendar, Tag, Share2, Twitter, Linkedin, Facebook, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { getPostBySlug, getRecentPosts, BlogPost as BlogPostType } from '../data/blogPosts';

const categoryLabels: Record<string, string> = {
  comparison: 'Comparisons',
  features: 'Features',
  benefits: 'Benefits',
  security: 'Security & Privacy',
  pricing: 'Pricing',
};

const categoryColors: Record<string, string> = {
  comparison: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
  features: 'bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300',
  benefits: 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300',
  security: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  pricing: 'bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-300',
};

export default function BlogPost() {
  const { slug } = useParams<{ slug: string }>();
  const [copied, setCopied] = useState(false);
  
  const post = slug ? getPostBySlug(slug) : undefined;
  const recentPosts = getRecentPosts(3).filter(p => p.slug !== slug);

  if (!post) {
    return <Navigate to="/blog" replace />;
  }

  const shareUrl = `https://app.albaselrealestate.ae/blog/${post.slug}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <>
      <Helmet>
        <title>{post.title} | TeamITSuite Blog</title>
        <meta name="description" content={post.description} />
        <meta name="keywords" content={post.keywords.join(', ')} />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={post.description} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={shareUrl} />
        <meta property="article:published_time" content={post.publishedAt} />
        <meta property="article:author" content={post.author} />
        <meta property="article:section" content={categoryLabels[post.category]} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={post.title} />
        <meta name="twitter:description" content={post.description} />
        <link rel="canonical" href={shareUrl} />
      </Helmet>

      <div className="min-h-screen bg-[hsl(var(--background))]">
        <article className="max-w-4xl mx-auto px-4 py-12">
          <Link 
            to="/blog" 
            className="inline-flex items-center gap-2 text-purple-600 hover:text-purple-700 mb-8 transition-colors"
            data-testid="link-back-blog"
          >
            <ArrowLeft size={18} />
            Back to Blog
          </Link>

          <header className="mb-10">
            <div className="flex items-center gap-2 mb-4">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${categoryColors[post.category]}`}>
                {categoryLabels[post.category]}
              </span>
            </div>
            
            <h1 className="text-3xl md:text-4xl font-bold text-[hsl(var(--text-primary))] mb-4 leading-tight">
              {post.title}
            </h1>
            
            <p className="text-lg text-[hsl(var(--text-secondary))] mb-6">
              {post.description}
            </p>
            
            <div className="flex flex-wrap items-center gap-4 text-sm text-[hsl(var(--text-secondary))] border-b border-[hsl(var(--border))] pb-6">
              <span className="flex items-center gap-1.5">
                <User size={14} />
                {post.author}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar size={14} />
                {formatDate(post.publishedAt)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock size={14} />
                {post.readTime}
              </span>
            </div>
          </header>

          <div 
            className="prose prose-lg max-w-none dark:prose-invert 
              prose-headings:text-[hsl(var(--text-primary))] 
              prose-p:text-[hsl(var(--text-secondary))]
              prose-strong:text-[hsl(var(--text-primary))]
              prose-li:text-[hsl(var(--text-secondary))]
              prose-a:text-purple-600 prose-a:no-underline hover:prose-a:underline
              prose-table:border prose-table:border-[hsl(var(--border))]
              prose-th:bg-[hsl(var(--surface))] prose-th:p-3
              prose-td:p-3 prose-td:border prose-td:border-[hsl(var(--border))]"
            dangerouslySetInnerHTML={{ __html: formatContent(post.content) }}
          />

          <div className="mt-10 pt-6 border-t border-[hsl(var(--border))]">
            <div className="flex flex-wrap items-center gap-2 mb-6">
              <Tag size={14} className="text-[hsl(var(--text-secondary))]" />
              {post.keywords.slice(0, 5).map((keyword, i) => (
                <span 
                  key={i}
                  className="px-2 py-1 rounded-md bg-[hsl(var(--surface))] text-xs text-[hsl(var(--text-secondary))]"
                >
                  {keyword}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-sm text-[hsl(var(--text-secondary))]">
                <Share2 size={14} />
                Share:
              </span>
              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(post.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-[hsl(var(--surface))] hover:bg-[hsl(var(--surface-hover))] transition-colors"
                data-testid="share-twitter"
              >
                <Twitter size={16} className="text-[#1DA1F2]" />
              </a>
              <a
                href={`https://www.linkedin.com/shareArticle?mini=true&url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(post.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-[hsl(var(--surface))] hover:bg-[hsl(var(--surface-hover))] transition-colors"
                data-testid="share-linkedin"
              >
                <Linkedin size={16} className="text-[#0A66C2]" />
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-[hsl(var(--surface))] hover:bg-[hsl(var(--surface-hover))] transition-colors"
                data-testid="share-facebook"
              >
                <Facebook size={16} className="text-[#1877F2]" />
              </a>
              <button
                onClick={handleCopyLink}
                className="p-2 rounded-lg bg-[hsl(var(--surface))] hover:bg-[hsl(var(--surface-hover))] transition-colors"
                data-testid="share-copy"
              >
                {copied ? (
                  <Check size={16} className="text-green-500" />
                ) : (
                  <Copy size={16} className="text-[hsl(var(--text-secondary))]" />
                )}
              </button>
            </div>
          </div>

          {recentPosts.length > 0 && (
            <div className="mt-12 pt-8 border-t border-[hsl(var(--border))]">
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-6">
                Related Articles
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {recentPosts.slice(0, 2).map(relatedPost => (
                  <Link
                    key={relatedPost.id}
                    to={`/blog/${relatedPost.slug}`}
                    className="block p-4 rounded-lg bg-[hsl(var(--surface))] border border-[hsl(var(--border))] hover:border-purple-500/50 transition-colors"
                    data-testid={`related-${relatedPost.id}`}
                  >
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium mb-2 ${categoryColors[relatedPost.category]}`}>
                      {categoryLabels[relatedPost.category]}
                    </span>
                    <h3 className="font-medium text-[hsl(var(--text-primary))] line-clamp-2">
                      {relatedPost.title}
                    </h3>
                    <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">{relatedPost.readTime}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="mt-12 p-6 rounded-xl bg-purple-600 text-white text-center">
            <h3 className="text-xl font-semibold mb-2">Ready to Transform Your Team?</h3>
            <p className="text-purple-100 mb-4">Experience the power of a 360° virtual manager that never sleeps.</p>
            <Link
              to="/register"
              className="inline-block px-6 py-2.5 rounded-lg bg-white text-purple-600 font-medium hover:bg-purple-50 transition-colors"
              data-testid="cta-register"
            >
              Start Free Trial
            </Link>
          </div>
        </article>
      </div>
    </>
  );
}

function formatContent(content: string): string {
  let html = content
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^\*\*(.+)\*\*$/gm, '<p><strong>$1</strong></p>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.+<\/li>\n?)+/g, '<ul>$&</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^\| .+ \|$/gm, (match) => {
      const cells = match.split('|').filter(c => c.trim());
      return '<tr>' + cells.map(c => `<td>${c.trim()}</td>`).join('') + '</tr>';
    });

  const tableMatch = html.match(/<tr>.*?<\/tr>/gs);
  if (tableMatch && tableMatch.length > 1) {
    const headerRow = tableMatch[0].replace(/<td>/g, '<th>').replace(/<\/td>/g, '</th>');
    const bodyRows = tableMatch.slice(2).join('');
    html = html.replace(/<tr>.*<\/tr>/gs, '');
    html += `<table><thead>${headerRow}</thead><tbody>${bodyRows}</tbody></table>`;
  }

  return `<p>${html}</p>`.replace(/<p><\/p>/g, '').replace(/<p>(<h[23]>)/g, '$1').replace(/(<\/h[23]>)<\/p>/g, '$1');
}
