import React, { useState, useEffect, useMemo } from 'react';
import { SidebarDrawer } from './components/SidebarDrawer';
import { CategoryNav } from './components/CategoryNav';
import { FeaturedArticleHero } from './components/FeaturedArticleHero';
import { ArticleCard } from './components/ArticleCard';
import { ArticleView } from './components/ArticleView';
import { AdminModal } from './components/AdminModal';
import { NewsletterSection } from './components/NewsletterSection';

import {
  Article,
  Comment,
  Category,
  ReactionType,
  UserReactions,
  NewsletterSubscriber,
  CategoryItem,
  Poll,
  UserPollVotes,
} from './types';
import {
  INITIAL_ARTICLES,
  INITIAL_COMMENTS,
  INITIAL_SUBSCRIBERS,
  INITIAL_CATEGORIES,
  INITIAL_POLLS,
  isObsoleteDemoArticle,
  isObsoleteDemoComment,
} from './data/initialArticles';
import { Sparkles, BookOpen, ShieldCheck, SlidersHorizontal, ArrowLeft } from 'lucide-react';
import { db } from './lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { BlogBackupData, createManualCloudBackup } from './lib/cloudBackupService';

import { OfficialShopHeader } from '../components/OfficialShopHeader';
import { Footer } from '../components/Footer';
import { ScrollToTopButton } from '../components/ScrollToTopButton';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  CandyCaneRibbonTrim,
  HollySprigCorner,
} from '../components/common/ChristmasThemeDecor';
import { useSiteTheme } from '../utils/siteTheme';
import { isAdminEmail } from '../utils/categoriesAndUrls';
import { MAIN_HOME_URL, navigateToPath, ROUTE_CHANGED_EVENT, ShopTabRoute } from '../utils/appRouter';
import { ShopStoreSettings } from '../types';
import {
  AdminBvButton,
  DirectEditToggleButton,
  DirectPageToolbar,
  DirectText,
} from '../components/common/DirectEditPrimitives';

const STORAGE_KEYS = {
  ARTICLES: 'sticky_kawaii_blog_articles_v2',
  COMMENTS: 'sticky_kawaii_blog_comments_v2',
  USER_REACTIONS: 'sticky_kawaii_blog_user_reactions_v2',
  ADMIN_AUTH: 'sticky_kawaii_blog_admin_auth_v2',
  SUBSCRIBERS: 'sticky_kawaii_blog_subscribers_v2',
  CATEGORIES: 'sticky_kawaii_blog_categories_v2',
  POLLS: 'sticky_kawaii_blog_polls_v2',
  USER_POLL_VOTES: 'sticky_kawaii_blog_user_poll_votes_v2',
  LAST_SYNC_TIMESTAMP: 'sticky_kawaii_blog_last_sync_timestamp_v2',
};

export interface BlogPortalProps {
  currentUserEmail?: string | null;
  isSubscriber?: boolean;
  initialArticleSlug?: string | null;
  settings?: ShopStoreSettings;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  onSwitchToHome?: () => void;
  onSwitchToShop?: (tab?: ShopTabRoute) => void;
  onSwitchToMailClub?: () => void;
  onSwitchToPostOffice?: () => void;
  onSwitchToGames?: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToContact?: () => void;
}

export const BlogPortal: React.FC<BlogPortalProps> = ({
  currentUserEmail,
  isSubscriber,
  initialArticleSlug,
  settings,
  onSaveSettings,
  onSwitchToHome,
  onSwitchToShop,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(true);
  const isSiteAdmin = Boolean(currentUserEmail && isAdminEmail(currentUserEmail));

  const defaultBlogCopy = useMemo(
    () => ({
      barTitle: settings?.blogPageCopy?.barTitle || 'Le Blog & Coulisses de l’Atelier',
      featuredEyebrow: settings?.blogPageCopy?.featuredEyebrow || 'À la une',
      allArticlesTitle: settings?.blogPageCopy?.allArticlesTitle || 'Derniers Articles & Actualités',
      emptyTitle: settings?.blogPageCopy?.emptyTitle || 'Aucun article publié pour le moment',
      emptySubtitle:
        settings?.blogPageCopy?.emptySubtitle ||
        "Aucun article n'est actuellement en ligne sur le blog. Reviens très vite pour découvrir mon actualité !",
    }),
    [settings?.blogPageCopy]
  );

  const [isDirectEditing, setIsDirectEditing] = useState(false);
  const [isSavingCopy, setIsSavingCopy] = useState(false);
  const [blogDraft, setBlogDraft] = useState(defaultBlogCopy);

  useEffect(() => {
    if (!isDirectEditing) {
      setBlogDraft(defaultBlogCopy);
    }
  }, [defaultBlogCopy, isDirectEditing]);

  const activeBlogCopy = isDirectEditing ? blogDraft : defaultBlogCopy;

  const handleSaveBlogCopy = async () => {
    if (!settings || !onSaveSettings) return;
    setIsSavingCopy(true);
    try {
      await onSaveSettings({
        ...settings,
        blogPageCopy: {
          ...(settings.blogPageCopy || {}),
          ...blogDraft,
        },
        updatedAt: Date.now(),
      });
      setIsDirectEditing(false);
    } finally {
      setIsSavingCopy(false);
    }
  };

  // Categories state
  const [categories, setCategories] = useState<CategoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load categories from storage', e);
    }
    return INITIAL_CATEGORIES;
  });

  // Articles state
  const [articles, setArticles] = useState<Article[]>(() => {
    try {
      const keys = [
        STORAGE_KEYS.ARTICLES,
        'sticky_kawaii_blog_articles_v2',
        'sticky_kawaii_blog_articles',
        'sticky_blog_articles',
      ];
      for (const k of keys) {
        const raw = localStorage.getItem(k);
        if (raw) {
          try {
            const loaded: Article[] = JSON.parse(raw);
            if (Array.isArray(loaded)) {
              const cleaned = loaded
                .filter((art) => !isObsoleteDemoArticle(art))
                .map((art) => ({
                  ...art,
                  author: {
                    ...art.author,
                    name: art.author?.name === 'Sticky' ? 'Karine' : art.author?.name || 'Karine',
                  },
                }));
              localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(cleaned));
              if (cleaned.length > 0) {
                return cleaned;
              }
            }
          } catch {}
        }
      }
    } catch (e) {
      console.error('Failed to load articles from storage', e);
    }
    const defaultArticles = INITIAL_ARTICLES.filter((art) => !isObsoleteDemoArticle(art)).map((art) => ({
      ...art,
      author: {
        ...art.author,
        name: art.author?.name === 'Sticky' ? 'Karine' : art.author?.name || 'Karine',
      },
    }));
    if (defaultArticles.length > 0) {
      localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(defaultArticles));
    }
    return defaultArticles;
  });

  // Comments state
  const [comments, setComments] = useState<Comment[]>(() => {
    try {
      const keys = [STORAGE_KEYS.COMMENTS, 'sticky_kawaii_blog_comments_v2', 'sticky_blog_comments'];
      for (const k of keys) {
        const raw = localStorage.getItem(k);
        if (raw) {
          try {
            const loaded: Comment[] = JSON.parse(raw);
            if (Array.isArray(loaded)) {
              const cleaned = loaded.filter((c) => !isObsoleteDemoComment(c));
              localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(cleaned));
              if (cleaned.length > 0) return cleaned;
            }
          } catch {}
        }
      }
    } catch (e) {
      console.error('Failed to load comments from storage', e);
    }
    return [];
  });

  // Newsletter Subscribers state
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SUBSCRIBERS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load subscribers from storage', e);
    }
    return INITIAL_SUBSCRIBERS;
  });

  // User Reactions state
  const [userReactions, setUserReactions] = useState<UserReactions>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER_REACTIONS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load user reactions', e);
    }
    return {};
  });

  // Polls state
  const [polls, setPolls] = useState<Poll[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.POLLS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load polls', e);
    }
    return INITIAL_POLLS;
  });

  const [userPollVotes, setUserPollVotes] = useState<UserPollVotes>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER_POLL_VOTES);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load user poll votes', e);
    }
    return {};
  });

  // Espace Auteur is strictly activated when connected to the BV (site admin account)
  const isAdminLoggedIn = isSiteAdmin;

  useEffect(() => {
    if (!isSiteAdmin) {
      setIsAdminModalOpen(false);
      try {
        localStorage.removeItem(STORAGE_KEYS.ADMIN_AUTH);
      } catch {}
    }
  }, [isSiteAdmin]);

  // One-time Firestore cloud read for blog_sync/latest with 5-minute TTL cache (avoids duplicate reads on reload or bootstrap)
  useEffect(() => {
    let active = true;
    try {
      const lastSyncTs = Number(localStorage.getItem('sk_ttl_blog_sync') || '0');
      const localRaw = localStorage.getItem(STORAGE_KEYS.ARTICLES);
      if (lastSyncTs > 0 && Date.now() - lastSyncTs < 5 * 60 * 1000 && localRaw) {
        setIsLoadingCloud(false);
        return () => {
          active = false;
        };
      }
    } catch {}

    const syncDocRef = doc(db, 'blog_sync', 'latest');
    getDoc(syncDocRef)
      .then((snapshot) => {
        if (!active) return;
        setIsLoadingCloud(false);
        try {
          localStorage.setItem('sk_ttl_blog_sync', String(Date.now()));
        } catch {}
        if (snapshot.exists()) {
          const cloudData = snapshot.data();
          const backupData = cloudData?.data;
          if (backupData) {
            const cloudArticles = (backupData.articles || []).filter(
              (art: Article) => !isObsoleteDemoArticle(art)
            );

            const localSaved = localStorage.getItem(STORAGE_KEYS.ARTICLES);
            let localArticles: Article[] = [];
            try {
              if (localSaved) {
                const parsed = JSON.parse(localSaved);
                if (Array.isArray(parsed)) {
                  localArticles = parsed.filter((a) => !isObsoleteDemoArticle(a));
                }
              }
            } catch {}

            if (cloudArticles.length > 0) {
              setArticles(cloudArticles);
              localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(cloudArticles));
            } else if (localArticles.length > 0 && isAdminLoggedIn) {
              setArticles(localArticles);
            } else {
              setArticles([]);
              localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify([]));
            }

            if (Array.isArray(backupData.categories) && backupData.categories.length > 0) {
              setCategories(backupData.categories);
              localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(backupData.categories));
            }
            if (Array.isArray(backupData.comments)) {
              const cleanComments = backupData.comments.filter((c: Comment) => !isObsoleteDemoComment(c));
              setComments(cleanComments);
              localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(cleanComments));
            }
            if (Array.isArray(backupData.subscribers)) {
              setSubscribers(backupData.subscribers);
              localStorage.setItem(STORAGE_KEYS.SUBSCRIBERS, JSON.stringify(backupData.subscribers));
            }
            if (Array.isArray(backupData.polls)) {
              setPolls(backupData.polls);
              localStorage.setItem(STORAGE_KEYS.POLLS, JSON.stringify(backupData.polls));
            }
            if (backupData.userPollVotes) {
              setUserPollVotes(backupData.userPollVotes);
              localStorage.setItem(STORAGE_KEYS.USER_POLL_VOTES, JSON.stringify(backupData.userPollVotes));
            }
            if (backupData.userReactions) {
              setUserReactions(backupData.userReactions);
              localStorage.setItem(STORAGE_KEYS.USER_REACTIONS, JSON.stringify(backupData.userReactions));
            }
            if (cloudData.timestamp) {
              localStorage.setItem(STORAGE_KEYS.LAST_SYNC_TIMESTAMP, cloudData.timestamp);
            }
          }
        } else if (!isAdminLoggedIn) {
          setArticles([]);
        }
      })
      .catch((error) => {
        if (!active) return;
        console.warn('Blog Firestore sync notice:', error);
        setIsLoadingCloud(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Navigation & View state
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(articles));
    } catch {}
  }, [articles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(comments));
    } catch {}
  }, [comments]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SUBSCRIBERS, JSON.stringify(subscribers));
    } catch {}
  }, [subscribers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.USER_REACTIONS, JSON.stringify(userReactions));
    } catch {}
  }, [userReactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    } catch {}
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.POLLS, JSON.stringify(polls));
    } catch {}
  }, [polls]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.USER_POLL_VOTES, JSON.stringify(userPollVotes));
    } catch {}
  }, [userPollVotes]);

  // Support clean /blog/<slug>, legacy #blog/<slug>, initialArticleSlug prop, ?article=<id>, and #article-<id>
  useEffect(() => {
    const handleUrlState = () => {
      const params = new URLSearchParams(window.location.search);
      const articleParam = params.get('article');
      const cleanPath = window.location.pathname.replace(/^\/+|\/+$/g, '').trim();
      const lowPath = cleanPath.toLowerCase();
      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      const lowHash = rawHash.toLowerCase();

      if ((lowPath === 'blog/admin' || lowHash === 'blog/admin' || params.get('admin') === 'true') && isAdminLoggedIn) {
        setIsAdminModalOpen(true);
      }

      let targetSlug: string | null = null;
      if (lowPath.startsWith('blog/')) {
        try {
          targetSlug = decodeURIComponent(cleanPath.slice(5)).trim() || null;
        } catch {
          targetSlug = cleanPath.slice(5).trim() || null;
        }
      } else if (lowHash.startsWith('blog/')) {
        try {
          targetSlug = decodeURIComponent(rawHash.slice(5).split('?')[0].split('&')[0]).trim() || null;
        } catch {
          targetSlug = rawHash.slice(5).trim() || null;
        }
      } else if (lowHash.startsWith('article-')) {
        targetSlug = rawHash.slice(8).trim() || null;
      } else if (articleParam) {
        targetSlug = articleParam.trim();
      } else if (initialArticleSlug && (lowPath === 'blog' || lowPath === '' || lowHash === 'blog' || lowHash === '')) {
        targetSlug = initialArticleSlug.trim();
      }

      if (targetSlug && targetSlug !== 'admin') {
        const target = articles.find((a) => a.id === targetSlug || a.slug === targetSlug);
        if (target) {
          setActiveArticleId(target.id);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (
        lowPath === 'blog' ||
        lowPath === 'le-blog' ||
        lowHash === 'blog' ||
        lowHash === 'le-blog' ||
        lowHash === 'articles'
      ) {
        setActiveArticleId(null);
      }
    };

    handleUrlState();
    window.addEventListener('popstate', handleUrlState);
    window.addEventListener('hashchange', handleUrlState);
    window.addEventListener(ROUTE_CHANGED_EVENT, handleUrlState);
    return () => {
      window.removeEventListener('popstate', handleUrlState);
      window.removeEventListener('hashchange', handleUrlState);
      window.removeEventListener(ROUTE_CHANGED_EVENT, handleUrlState);
    };
  }, [articles, initialArticleSlug, isAdminLoggedIn]);

  const isArticlePublic = (art: Article): boolean => {
    if (art.status === 'draft') return false;
    if (art.status === 'scheduled') {
      if (!art.scheduledAt) return false;
      const schedDate = new Date(art.scheduledAt).getTime();
      return !isNaN(schedDate) && schedDate <= Date.now();
    }
    return art.status === 'published';
  };

  const currentArticle = useMemo(() => {
    if (!activeArticleId) return null;
    const found = articles.find((a) => a.id === activeArticleId) || null;
    if (!found) return null;
    if (!isArticlePublic(found) && !isAdminLoggedIn) {
      return null;
    }
    return found;
  }, [activeArticleId, articles, isAdminLoggedIn]);

  const featuredArticle = useMemo(() => {
    return (
      articles.find((a) => a.featured && isArticlePublic(a)) ||
      articles.find((a) => isArticlePublic(a)) ||
      (isAdminLoggedIn ? articles[0] : undefined)
    );
  }, [articles, isAdminLoggedIn]);

  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      if (!isArticlePublic(art) && !isAdminLoggedIn) return false;
      if (selectedCategory !== 'all' && art.category !== selectedCategory) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const inTitle = art.title.toLowerCase().includes(query);
        const inSummary = art.summary.toLowerCase().includes(query);
        const inContent = art.content.toLowerCase().includes(query);
        const inTags = art.tags.some((t) => t.toLowerCase().includes(query));
        if (!inTitle && !inSummary && !inContent && !inTags) return false;
      }

      return true;
    });
  }, [articles, selectedCategory, searchQuery, isAdminLoggedIn]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    categories.forEach((c) => {
      counts[c.name] = 0;
    });
    articles.forEach((art) => {
      if (!isArticlePublic(art) && !isAdminLoggedIn) return;
      counts.all += 1;
      if (counts[art.category] !== undefined) {
        counts[art.category] += 1;
      } else {
        counts[art.category] = 1;
      }
    });
    return counts;
  }, [articles, categories, isAdminLoggedIn]);

  const currentComments = useMemo(() => {
    if (!currentArticle) return [];
    return comments.filter((c) => c.articleId === currentArticle.id);
  }, [comments, currentArticle]);

  const relatedArticles = useMemo(() => {
    if (!currentArticle) return [];
    return articles.filter(
      (a) => a.id !== currentArticle.id && (isArticlePublic(a) || isAdminLoggedIn)
    );
  }, [articles, currentArticle, isAdminLoggedIn]);

  // Handlers (clean SEO /blog/<slug> SPA routing)
  const handleOpenArticle = (article: Article) => {
    setActiveArticleId(article.id);
    navigateToPath(`/blog/${encodeURIComponent(article.slug || article.id)}`, { silent: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToHome = () => {
    setActiveArticleId(null);
    navigateToPath('/blog', { silent: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReact = (articleId: string, reactionType: ReactionType) => {
    const articleReactions = userReactions[articleId] || {};
    const hasReacted = !!articleReactions[reactionType];
    const delta = hasReacted ? -1 : 1;

    setArticles((prev) =>
      prev.map((art) => {
        if (art.id !== articleId) return art;
        return {
          ...art,
          reactions: {
            ...art.reactions,
            [reactionType]: Math.max(0, (art.reactions[reactionType] || 0) + delta),
          },
        };
      })
    );

    setUserReactions((prev) => ({
      ...prev,
      [articleId]: {
        ...prev[articleId],
        [reactionType]: !hasReacted,
      },
    }));
  };

  const handleAddComment = (
    articleId: string,
    author: string,
    content: string,
    avatarIcon?: string
  ) => {
    const colors = [
      'bg-[#EEF6F3] text-[#21463A]',
      'bg-[#FDF1F2] text-[#B82E3D]',
      'bg-[#FDF6E3] text-[#8E6518]',
      'bg-emerald-100 text-emerald-800',
    ];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    const newComment: Comment = {
      id: `comm-${Date.now()}`,
      articleId,
      author,
      avatarColor: randomColor,
      avatarIcon: avatarIcon || '🎄',
      content,
      createdAt: "À l'instant",
    };

    setComments((prev) => [newComment, ...prev]);
  };

  const handleDeleteComment = (commentId: string) => {
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  const handleAdminLogin = (): boolean => isAdminLoggedIn;

  const handleAdminLogout = () => {
    setIsAdminModalOpen(false);
  };

  const handleSaveArticle = async (savedArticle: Article) => {
    const currentArticles =
      articles.length > 0
        ? articles
        : (() => {
            try {
              const s = localStorage.getItem(STORAGE_KEYS.ARTICLES);
              return s ? JSON.parse(s) : [];
            } catch {
              return [];
            }
          })();

    const cleanCurrent = currentArticles.filter((a: Article) => !isObsoleteDemoArticle(a));
    const exists = cleanCurrent.some((a: Article) => a.id === savedArticle.id);
    const updatedArticles = exists
      ? cleanCurrent.map((a: Article) => (a.id === savedArticle.id ? savedArticle : a))
      : [savedArticle, ...cleanCurrent];

    setArticles(updatedArticles);
    localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(updatedArticles));

    try {
      const payload: BlogBackupData = {
        articles: updatedArticles,
        categories,
        comments,
        subscribers,
        polls,
        userPollVotes,
        userReactions,
      };
      const res = await createManualCloudBackup(payload, `Publication article : ${savedArticle.title}`);
      localStorage.setItem(STORAGE_KEYS.LAST_SYNC_TIMESTAMP, res.timestamp);
    } catch (e) {
      console.warn('Background cloud sync warning:', e);
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    const currentArticles =
      articles.length > 0
        ? articles
        : (() => {
            try {
              const s = localStorage.getItem(STORAGE_KEYS.ARTICLES);
              return s ? JSON.parse(s) : [];
            } catch {
              return [];
            }
          })();

    const updatedArticles = currentArticles
      .filter((a: Article) => !isObsoleteDemoArticle(a))
      .filter((a: Article) => a.id !== articleId);

    setArticles(updatedArticles);
    localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(updatedArticles));

    if (activeArticleId === articleId) {
      handleBackToHome();
    }

    try {
      const payload: BlogBackupData = {
        articles: updatedArticles,
        categories,
        comments,
        subscribers,
        polls,
        userPollVotes,
        userReactions,
      };
      const res = await createManualCloudBackup(payload, `Suppression article ${articleId}`);
      localStorage.setItem(STORAGE_KEYS.LAST_SYNC_TIMESTAMP, res.timestamp);
    } catch (e) {
      console.warn('Background cloud sync warning:', e);
    }
  };

  const handleSaveCategory = (savedCategory: CategoryItem, oldName?: string) => {
    setCategories((prev) => {
      const exists = prev.some((c) => c.id === savedCategory.id);
      if (exists) {
        return prev.map((c) => (c.id === savedCategory.id ? savedCategory : c));
      } else {
        return [...prev, savedCategory];
      }
    });

    if (oldName && oldName !== savedCategory.name) {
      setArticles((prev) =>
        prev.map((art) => (art.category === oldName ? { ...art, category: savedCategory.name } : art))
      );
      if (selectedCategory === oldName) {
        setSelectedCategory(savedCategory.name);
      }
    }
  };

  const handleDeleteCategory = (categoryId: string) => {
    const categoryToDelete = categories.find((c) => c.id === categoryId);
    if (!categoryToDelete) return;

    const remaining = categories.filter((c) => c.id !== categoryId);
    const fallbackCategoryName = remaining.length > 0 ? remaining[0].name : 'Général';

    setCategories(remaining);

    setArticles((prev) =>
      prev.map((art) =>
        art.category === categoryToDelete.name ? { ...art, category: fallbackCategoryName } : art
      )
    );

    if (selectedCategory === categoryToDelete.name) {
      setSelectedCategory('all');
    }
  };

  const handleResetDefaults = () => {
    setArticles(INITIAL_ARTICLES);
    setComments(INITIAL_COMMENTS);
    setSubscribers(INITIAL_SUBSCRIBERS);
    setCategories(INITIAL_CATEGORIES);
    setPolls(INITIAL_POLLS);
    setUserReactions({});
    setUserPollVotes({});
    localStorage.removeItem(STORAGE_KEYS.ARTICLES);
    localStorage.removeItem(STORAGE_KEYS.COMMENTS);
    localStorage.removeItem(STORAGE_KEYS.SUBSCRIBERS);
    localStorage.removeItem(STORAGE_KEYS.CATEGORIES);
    localStorage.removeItem(STORAGE_KEYS.POLLS);
    localStorage.removeItem(STORAGE_KEYS.USER_REACTIONS);
    localStorage.removeItem(STORAGE_KEYS.USER_POLL_VOTES);
  };

  const handleVote = (pollId: string, optionId: string) => {
    if (userPollVotes[pollId]) return;
    setUserPollVotes((prev) => ({ ...prev, [pollId]: optionId }));

    setPolls((prev) =>
      prev.map((poll) => {
        if (poll.id !== pollId) return poll;
        const updatedOptions = poll.options.map((opt) =>
          opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
        );
        return {
          ...poll,
          options: updatedOptions,
          totalVotes: poll.totalVotes + 1,
        };
      })
    );
  };

  const handleSubscribe = (newEmail: string): boolean => {
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail) return false;

    setSubscribers((prev) => {
      const alreadyExists = prev.some((s) => s.email.toLowerCase() === cleanEmail);
      if (alreadyExists) return prev;

      const newSub: NewsletterSubscriber = {
        id: `sub-${Date.now()}`,
        email: cleanEmail,
        subscribedAt: new Date().toISOString(),
        source: 'Formulaire bas de page (Blog)',
      };
      return [newSub, ...prev];
    });
    return true;
  };

  const handleAddSubscriber = (newEmail: string): boolean => {
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail) return false;

    let added = false;
    setSubscribers((prev) => {
      const alreadyExists = prev.some((s) => s.email.toLowerCase() === cleanEmail);
      if (alreadyExists) {
        added = false;
        return prev;
      }
      added = true;
      const newSub: NewsletterSubscriber = {
        id: `sub-${Date.now()}`,
        email: cleanEmail,
        subscribedAt: new Date().toISOString(),
        source: 'Ajout manuel (Studio)',
      };
      return [newSub, ...prev];
    });
    return added;
  };

  const handleDeleteSubscriber = (subscriberId: string) => {
    setSubscribers((prev) => prev.filter((s) => s.id !== subscriberId));
  };

  const handleRestoreData = async (restored: BlogBackupData) => {
    if (!restored) return;

    const cleanArticles = Array.isArray(restored.articles)
      ? restored.articles.filter((a) => !isObsoleteDemoArticle(a))
      : [];
    setArticles(cleanArticles);
    localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(cleanArticles));
    restored.articles = cleanArticles;

    if (restored.categories && Array.isArray(restored.categories)) {
      setCategories(restored.categories);
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(restored.categories));
    }
    if (restored.comments && Array.isArray(restored.comments)) {
      const cleanComments = restored.comments.filter((c) => !isObsoleteDemoComment(c));
      setComments(cleanComments);
      localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(cleanComments));
      restored.comments = cleanComments;
    }
    if (restored.subscribers && Array.isArray(restored.subscribers)) {
      setSubscribers(restored.subscribers);
      localStorage.setItem(STORAGE_KEYS.SUBSCRIBERS, JSON.stringify(restored.subscribers));
    }
    if (restored.polls && Array.isArray(restored.polls)) {
      setPolls(restored.polls);
      localStorage.setItem(STORAGE_KEYS.POLLS, JSON.stringify(restored.polls));
    }
    if (restored.userPollVotes && typeof restored.userPollVotes === 'object') {
      setUserPollVotes(restored.userPollVotes);
      localStorage.setItem(STORAGE_KEYS.USER_POLL_VOTES, JSON.stringify(restored.userPollVotes));
    }
    if (restored.userReactions && typeof restored.userReactions === 'object') {
      setUserReactions(restored.userReactions);
      localStorage.setItem(STORAGE_KEYS.USER_REACTIONS, JSON.stringify(restored.userReactions));
    }

    try {
      const res = await createManualCloudBackup(
        restored,
        `Restauration sauvegarde et synchronisation (${cleanArticles.length} article(s))`
      );
      localStorage.setItem(STORAGE_KEYS.LAST_SYNC_TIMESTAMP, res.timestamp);
    } catch (e) {
      console.error('Failed to auto-sync restored data to cloud', e);
    }
  };

  const handleSyncToCloud = async (note = 'Synchronisation manuelle') => {
    const currentArticles =
      articles.length > 0
        ? articles
        : (() => {
            try {
              const s = localStorage.getItem(STORAGE_KEYS.ARTICLES);
              return s ? JSON.parse(s) : [];
            } catch {
              return [];
            }
          })();

    const cleanArticles = currentArticles.filter((a: Article) => !isObsoleteDemoArticle(a));

    const payload: BlogBackupData = {
      articles: cleanArticles,
      categories,
      comments: comments.filter((c) => !isObsoleteDemoComment(c)),
      subscribers,
      polls,
      userPollVotes,
      userReactions,
    };
    const res = await createManualCloudBackup(payload, note);
    localStorage.setItem(STORAGE_KEYS.LAST_SYNC_TIMESTAMP, res.timestamp);
    return res;
  };

  return (
    <div className="min-h-screen flex flex-col text-[#1E3A30] font-postal-sans">
      {/* Unified Site Christmas Header */}
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenHome={onSwitchToHome}
        onOpenShop={onSwitchToShop}
        onOpenShopBV={() => {
          if (onSwitchToShop) {
            onSwitchToShop('bv');
          } else {
            window.location.href = `${MAIN_HOME_URL}bv`;
          }
        }}
        onOpenMailClub={onSwitchToMailClub}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenGames={onSwitchToGames}
        onOpenAdvent={onSwitchToAdvent}
        onOpenContact={onSwitchToContact}
        onOpenBlog={handleBackToHome}
      />

      {/* Compact Blog Utility Bar */}
      <div
        className={`backdrop-blur-sm border-b sticky top-0 z-30 ${
          isNoel
            ? 'bg-[#FFFDFB]/95 border-[#EAC8CB]'
            : siteTheme === 'hiver'
            ? 'bg-white/95 border-[#C7DCEB]'
            : 'bg-white/95 border-[#D4E0DC]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                isNoel
                  ? 'bg-[#FFF5F5] hover:bg-[#FCE8EA] text-[#9E1E2C] border-[#EAC8CB]'
                  : 'bg-[#EEF6F3] hover:bg-[#DCECE6] text-[#21463A] border-[#D4E0DC]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Catégories</span>
            </button>

            {currentArticle ? (
              <button
                type="button"
                onClick={handleBackToHome}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#B82E3D] hover:bg-[#FDF1F2] transition-colors cursor-pointer truncate"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Le Blog de l&apos;Atelier</span>
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-[#5C534A] min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#C99A3B] shrink-0" />
                <DirectText
                  as="span"
                  editing={isDirectEditing}
                  value={activeBlogCopy.barTitle}
                  onChange={(val) => setBlogDraft((d) => ({ ...d, barTitle: val }))}
                />
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdminLoggedIn && settings && onSaveSettings && (
              <DirectEditToggleButton
                editing={isDirectEditing}
                onClick={() => {
                  if (isDirectEditing) {
                    setBlogDraft(defaultBlogCopy);
                    setIsDirectEditing(false);
                  } else {
                    setBlogDraft(defaultBlogCopy);
                    setIsDirectEditing(true);
                  }
                }}
              />
            )}
            {isAdminLoggedIn && (
              <AdminBvButton
                onClick={() => {
                  if (onSwitchToShop) {
                    onSwitchToShop('bv');
                  } else if (typeof (window as any).__onOpenShopBV === 'function') {
                    (window as any).__onOpenShopBV();
                  } else {
                    navigateToPath('/bv');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
              />
            )}
            {isAdminLoggedIn && (
              <button
                type="button"
                onClick={() => setIsAdminModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[#21463A] border border-[#E6D9C3] text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#B82E3D]" />
                <span>Studio Auteur (Blog)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {isAdminLoggedIn && isDirectEditing && (
        <DirectPageToolbar
          pageLabel="Le Blog de l'Atelier"
          isSaving={isSavingCopy}
          onSave={handleSaveBlogCopy}
          onCancel={() => {
            setBlogDraft(defaultBlogCopy);
            setIsDirectEditing(false);
          }}
          extraActions={
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F3D27A] border border-white/20 text-xs font-semibold cursor-pointer"
            >
              Ouvrir Studio Auteur (Articles)
            </button>
          }
        />
      )}

      {/* Sidebar Drawer */}
      <SidebarDrawer
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          if (activeArticleId) {
            handleBackToHome();
          }
        }}
        selectedCategory={selectedCategory}
        categories={categories}
        onOpenAdmin={() => setIsAdminModalOpen(true)}
        isAdminLoggedIn={isAdminLoggedIn}
        onSwitchToHome={onSwitchToHome}
        onSwitchToShop={onSwitchToShop}
        onSwitchToMailClub={onSwitchToMailClub}
        onSwitchToGames={onSwitchToGames}
        onSwitchToContact={onSwitchToContact}
      />

      {/* Main Content Area on Christmas Background */}
      <main className={`flex-1 ${CHRISTMAS_PAGE_BG}`}>
        <FestivePineGarland />

        {currentArticle ? (
          <ArticleView
            article={currentArticle}
            comments={currentComments}
            userReactions={userReactions}
            polls={polls}
            userPollVotes={userPollVotes}
            onVote={handleVote}
            onBack={handleBackToHome}
            onReact={handleReact}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            isAdminLoggedIn={isAdminLoggedIn}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              handleBackToHome();
            }}
            relatedArticles={relatedArticles}
            onSelectArticle={handleOpenArticle}
            onOpenShop={() => onSwitchToShop?.('all')}
          />
        ) : (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
            {/* Featured Article Section */}
            {selectedCategory === 'all' && !searchQuery && featuredArticle && (
              <FeaturedArticleHero
                article={featuredArticle}
                onReadArticle={handleOpenArticle}
                featuredBadgeLabel={activeBlogCopy.featuredEyebrow}
              />
            )}

            {/* Category Filter Bar & Live Search */}
            <CategoryNav
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              counts={categoryCounts}
              categories={categories}
            />

            {/* Section Heading */}
            <div
              className={`flex items-center justify-between gap-3 mb-6 pb-3.5 border-b ${
                isNoel
                  ? 'border-[#EAC8CB]'
                  : siteTheme === 'hiver'
                  ? 'border-[#C7DCEB]'
                  : 'border-[#D4E0DC]'
              }`}
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                {isNoel && (
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-7 rounded-full bg-gradient-to-b from-[#C62839] via-[#C99A3B] to-[#21463A] shrink-0"
                  />
                )}
                {searchQuery ? (
                  <h3 className="font-editorial text-lg sm:text-2xl font-extrabold text-[#1E3A30]">
                    <span>Résultats pour « {searchQuery} »</span>
                  </h3>
                ) : selectedCategory === 'all' ? (
                  <DirectText
                    as="h2"
                    editing={isDirectEditing}
                    value={activeBlogCopy.allArticlesTitle}
                    onChange={(val) => setBlogDraft((d) => ({ ...d, allArticlesTitle: val }))}
                    className="font-editorial text-lg sm:text-2xl font-extrabold text-[#1E3A30]"
                  />
                ) : (
                  <h3 className="font-editorial text-lg sm:text-2xl font-extrabold text-[#1E3A30]">
                    <span>{selectedCategory}</span>
                  </h3>
                )}
                <Sparkles className={`w-4 h-4 shrink-0 ${isNoel ? 'text-[#C62839]' : 'text-[#C99A3B]'}`} />
              </div>

              <span
                className={`text-xs font-bold px-3.5 py-1.5 rounded-full border shrink-0 ${
                  isNoel
                    ? 'text-[#9E1E2C] bg-[#FFF5F5] border-[#EAC8CB] shadow-xs'
                    : 'text-[#5C534A] bg-white/80 border-[#D4E0DC]'
                }`}
              >
                {filteredArticles.length} article{filteredArticles.length > 1 ? 's' : ''}
              </span>
            </div>

            {/* Articles Grid */}
            {isLoadingCloud && articles.length === 0 ? (
              <div className="min-h-[320px] w-full" aria-hidden="true" />
            ) : filteredArticles.length === 0 ? (
              <div
                className={`relative rounded-[26px] overflow-hidden text-center max-w-lg mx-auto shadow-xs ${
                  isNoel
                    ? 'bg-[#FFFDFB] border-2 border-[#C99A3B]/60'
                    : siteTheme === 'hiver'
                    ? 'bg-white border border-[#BFD6E8]'
                    : 'bg-white border border-[#DACAEF]'
                }`}
              >
                <CandyCaneRibbonTrim className="shrink-0" />
                {isNoel && <HollySprigCorner className="top-3 right-3 opacity-85" />}
                <div className="p-12">
                  <div
                    className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-4 border ${
                      isNoel
                        ? 'bg-[#FFF5F5] text-[#C62839] border-[#EAC8CB]'
                        : 'bg-[#EEF6F3] text-[#21463A] border-[#D4E0DC]'
                    }`}
                  >
                    <BookOpen className="w-8 h-8" />
                  </div>
                  {articles.length === 0 ? (
                    <>
                      <DirectText
                        as="h3"
                        editing={isDirectEditing}
                        value={activeBlogCopy.emptyTitle}
                        onChange={(val) => setBlogDraft((d) => ({ ...d, emptyTitle: val }))}
                        className="font-editorial text-lg font-extrabold text-[#1E3A30] mb-2"
                      />
                      <DirectText
                        as="p"
                        multiline
                        editing={isDirectEditing}
                        value={activeBlogCopy.emptySubtitle}
                        onChange={(val) => setBlogDraft((d) => ({ ...d, emptySubtitle: val }))}
                        className="text-xs sm:text-sm text-[#5C534A] mb-6 leading-relaxed"
                      />
                    </>
                  ) : (
                    <>
                      <h4 className="font-editorial text-lg font-extrabold text-[#1E3A30] mb-2">
                        Aucun article trouvé
                      </h4>
                      <p className="text-xs sm:text-sm text-[#5C534A] mb-6 leading-relaxed">
                        Aucun article ne correspond à ta recherche ou catégorie actuelle. Essaie d'autres mots-clés ou réinitialise les filtres.
                      </p>
                    </>
                  )}
                  {articles.length > 0 && (
                    <button
                      onClick={() => {
                        setSelectedCategory('all');
                        setSearchQuery('');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#C62839] hover:bg-[#A61E2D] text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
                    >
                      Voir tous les articles
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {filteredArticles.map((article) => (
                  <ArticleCard
                    key={article.id}
                    article={article}
                    onReadArticle={handleOpenArticle}
                  />
                ))}
              </div>
            )}

            {/* Newsletter Subscription Block */}
            <div className="mt-12 sm:mt-16">
              <NewsletterSection onSubscribe={handleSubscribe} />
            </div>
          </div>
        )}
      </main>

      {/* Unified Christmas Site Footer */}
      <Footer />
      <ScrollToTopButton />

      {/* Admin Modal & Article Editor (Activated exclusively when connected to BV) */}
      {isAdminLoggedIn && (
        <AdminModal
          isOpen={isAdminModalOpen}
          onClose={() => setIsAdminModalOpen(false)}
          articles={articles}
          comments={comments}
          subscribers={subscribers}
          categories={categories}
          onSaveArticle={handleSaveArticle}
          onDeleteArticle={handleDeleteArticle}
          onDeleteComment={handleDeleteComment}
          onDeleteSubscriber={handleDeleteSubscriber}
          onAddSubscriber={handleAddSubscriber}
          onSaveCategory={handleSaveCategory}
          onDeleteCategory={handleDeleteCategory}
          onResetDefaults={handleResetDefaults}
          isAdminLoggedIn={isAdminLoggedIn}
          onLogin={handleAdminLogin}
          onLogout={handleAdminLogout}
          onPreviewArticle={handleOpenArticle}
          onRestoreData={handleRestoreData}
          onSyncToCloud={handleSyncToCloud}
          polls={polls}
          userPollVotes={userPollVotes}
          userReactions={userReactions}
        />
      )}
    </div>
  );
};

export default BlogPortal;
