import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { ArrowLeft, Clock, User, ChevronRight, Search, Filter } from 'lucide-react';
import { blogPosts, BlogPost } from '../data/blogPosts';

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

export default function Blog() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const filteredPosts = blogPosts.filter(post => {
    const matchesSearch = post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          post.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || post.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = ['all', ...new Set(blogPosts.map(p => p.category))];

  return (
    <>
      <Helmet>
        <title>Blog | TeamITSuite - 360° Virtual Manager Insights</title>
        <meta name="description" content="Explore insights on AI-powered team management, virtual manager capabilities, productivity tips, and how TeamITSuite transforms organizational operations." />
        <meta name="keywords" content="TeamITSuite blog, virtual manager insights, AI management, team productivity, enterprise automation" />
        <meta property="og:title" content="TeamITSuite Blog - Virtual Manager Insights" />
        <meta property="og:description" content="Learn how AI-powered virtual management is transforming teams worldwide." />
        <meta property="og:type" content="website" />
      </Helmet>

      <div className="min-h-screen bg-[hsl(var(--background))]">
        <div className="max-w-6xl mx-auto px-4 py-12">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-purple-600 hover:text-purple-700 mb-8 transition-colors"
            data-testid="link-back-home"
          >
            <ArrowLeft size={18} />
            Back to Home
          </Link>

          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-bold text-[hsl(var(--text-primary))] mb-4">
              TeamITSuite Blog
            </h1>
            <p className="text-lg text-[hsl(var(--text-secondary))] max-w-2xl mx-auto">
              Insights on AI-powered management, productivity strategies, and the future of work
            </p>
          </div>

          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[hsl(var(--surface))] border border-[hsl(var(--border))] text-[hsl(var(--text-primary))] placeholder:text-gray-400 focus:outline-none focus:border-purple-500"
                data-testid="input-search-blog"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
              <Filter size={16} className="text-gray-400 flex-shrink-0" />
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                    selectedCategory === cat
                      ? 'bg-purple-600 text-white'
                      : 'bg-[hsl(var(--surface))] text-[hsl(var(--text-secondary))] hover:bg-[hsl(var(--surface-hover))]'
                  }`}
                  data-testid={`filter-${cat}`}
                >
                  {cat === 'all' ? 'All' : categoryLabels[cat] || cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredPosts.map((post) => (
              <BlogCard key={post.id} post={post} />
            ))}
          </div>

          {filteredPosts.length === 0 && (
            <div className="text-center py-16">
              <p className="text-[hsl(var(--text-secondary))]">No articles found matching your criteria.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function BlogCard({ post }: { post: BlogPost }) {
  return (
    <Link 
      to={`/blog/${post.slug}`}
      className="block bg-[hsl(var(--surface))] rounded-xl border border-[hsl(var(--border))] p-6 hover:border-purple-500/50 hover:shadow-lg transition-all group"
      data-testid={`blog-card-${post.id}`}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${categoryColors[post.category]}`}>
          {categoryLabels[post.category]}
        </span>
      </div>
      
      <h2 className="text-lg font-semibold text-[hsl(var(--text-primary))] mb-2 group-hover:text-purple-600 transition-colors line-clamp-2">
        {post.title}
      </h2>
      
      <p className="text-sm text-[hsl(var(--text-secondary))] mb-4 line-clamp-3">
        {post.description}
      </p>
      
      <div className="flex items-center justify-between text-xs text-[hsl(var(--text-secondary))]">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <User size={12} />
            {post.author}
          </span>
          <span className="flex items-center gap-1">
            <Clock size={12} />
            {post.readTime}
          </span>
        </div>
        <ChevronRight size={16} className="text-purple-600 group-hover:translate-x-1 transition-transform" />
      </div>
    </Link>
  );
}
