//app.js - الإصدار الكامل بعد التعديل
import { 
  auth, database, storage, onAuthStateChanged, signOut, ref, onValue, 
  serverTimestamp, push, set, update, remove, query, orderByChild, equalTo 
} from './firebase.js';

// عناصر DOM
const postsContainer = document.getElementById('posts-container');
const adminIcon = document.getElementById('admin-icon');
const loadingOverlay = document.getElementById('loading-overlay');
const uploadProgress = document.getElementById('upload-progress');
const notificationsIcon = document.getElementById('notifications-icon');
const profileHeaderIcon = document.getElementById('profile-header-icon');
const moreIcon = document.getElementById('more-icon');

// متغيرات النظام
let currentUserData = null;
let adminUsers = [];
let currentPosts = [];
let currentFilter = { type: '', location: '' };

// تحميل المنشورات عند بدء التحميل
document.addEventListener('DOMContentLoaded', () => {
  loadPosts();
  checkAuthState();
  initFiltersAndSearch();
  setupEventListeners();
  loadAdminUsers();
});

// إعداد مستمعي الأحداث
function setupEventListeners() {
  // أيقونة الإشعارات
  if (notificationsIcon) {
    notificationsIcon.addEventListener('click', () => {
      alert('صفحة الإشعارات قيد التطوير');
    });
  }

  // أيقونة المزيد
  if (moreIcon) {
    moreIcon.addEventListener('click', () => {
      alert('خيارات إضافية قيد التطوير');
    });
  }

  // أيقونة الملف الشخصي
  if (profileHeaderIcon) {
    profileHeaderIcon.addEventListener('click', () => {
      if (currentUserData) {
        alert(`مرحباً ${currentUserData.name || 'مستخدم تسريع'}`);
      } else {
        alert('يرجى تسجيل الدخول للوصول إلى الملف الشخصي');
      }
    });
  }

  // أيقونة الإدارة
  if (adminIcon) {
    adminIcon.addEventListener('click', () => {
      alert('لوحة الإدارة - هذه الميزة للمشرفين فقط');
    });
  }
}

// التحقق من حالة المصادقة
function checkAuthState() {
  onAuthStateChanged(auth, user => {
    if (user) {
      // تحميل بيانات المستخدم الحالي
      const userRef = ref(database, 'users/' + user.uid);
      onValue(userRef, (snapshot) => {
        if (snapshot.exists()) {
          currentUserData = snapshot.val();
          currentUserData.uid = user.uid;
          updateUIForLoggedInUser();
        }
      }, { onlyOnce: true });
    } else {
      updateUIForLoggedOutUser();
    }
    hideLoading();
  });
}

// تحديث الواجهة للمستخدم المسجل
function updateUIForLoggedInUser() {
  // إظهار أيقونة الإدارة إذا كان المستخدم مشرفاً
  if (currentUserData && currentUserData.isAdmin) {
    adminIcon.style.display = 'flex';
  }
}

// تحديث الواجهة للمستخدم غير المسجل
function updateUIForLoggedOutUser() {
  adminIcon.style.display = 'none';
}

// تحميل المشرفين
function loadAdminUsers() {
  const usersRef = ref(database, 'users');
  onValue(usersRef, (snapshot) => {
    adminUsers = [];
    if (snapshot.exists()) {
      const users = snapshot.val();
      for (const userId in users) {
        if (users[userId].isAdmin) {
          adminUsers.push(userId);
        }
      }
    }
  });
}

// تحميل المنشورات للجميع
function loadPosts() {
  showLoading();
  const postsRef = ref(database, 'posts');
  onValue(postsRef, (snapshot) => {
    postsContainer.innerHTML = '';
    currentPosts = [];
    
    if (snapshot.exists()) {
      const postsData = snapshot.val();
      const postsArray = [];
      
      for (const postId in postsData) {
        postsArray.push({
          id: postId,
          ...postsData[postId]
        });
      }
      
      // ترتيب المنشورات من الأحدث إلى الأقدم
      postsArray.sort((a, b) => b.timestamp - a.timestamp);
      currentPosts = postsArray;
      
      // عرض المنشورات
      postsArray.forEach(post => {
        const postCard = createPostCard(post);
        postsContainer.appendChild(postCard);
      });
    } else {
      postsContainer.innerHTML = `
        <div class="no-posts">
          <i class="fas fa-feather-alt"></i>
          <h3>لا توجد منشورات بعد</h3>
          <p>كن أول من ينشر محتوى على تسريع</p>
        </div>
      `;
    }
    hideLoading();
  });
}

// إنشاء بطاقة منشور
function createPostCard(post) {
  const postCard = document.createElement('div');
  postCard.className = 'post-card';
  postCard.dataset.type = post.category || '';
  postCard.dataset.location = post.location || '';
  
  const postTime = post.timestamp ? formatTimeAgo(post.timestamp) : 'غير معروف';
  
  postCard.innerHTML = `
    <div class="post-header">
      <div class="post-user-info">
        <div class="post-user-avatar">
          <i class="fas fa-user"></i>
        </div>
        <div class="post-user-details">
          <h3>${post.authorName || 'مستخدم تسريع'}</h3>
          <span>${postTime}</span>
        </div>
      </div>
      <button class="post-more">
        <i class="fas fa-ellipsis-h"></i>
      </button>
    </div>
    <div class="post-content">
      <p class="post-text">${post.content || ''}</p>
      ${post.imageUrl ? `<img src="${post.imageUrl}" class="post-image" alt="صورة المنشور">` : ''}
    </div>
    <div class="post-stats">
      <span><i class="fas fa-heart"></i> ${post.likes ? Object.keys(post.likes).length : 0}</span>
      <span><i class="fas fa-comment"></i> ${post.comments ? Object.keys(post.comments).length : 0}</span>
      <span><i class="fas fa-share"></i> ${post.shares || 0}</span>
    </div>
    <div class="post-actions">
      <button class="post-action like-btn" data-postid="${post.id}">
        <i class="far fa-heart"></i>
        <span>إعجاب</span>
      </button>
      <button class="post-action comment-btn" data-postid="${post.id}">
        <i class="far fa-comment"></i>
        <span>تعليق</span>
      </button>
      <button class="post-action share-btn" data-postid="${post.id}">
        <i class="far fa-share-square"></i>
        <span>مشاركة</span>
      </button>
    </div>
  `;
  
  // إضافة مستمعي الأحداث للأزرار
  const likeBtn = postCard.querySelector('.like-btn');
  likeBtn.addEventListener('click', () => handleLikePost(post.id));
  
  const commentBtn = postCard.querySelector('.comment-btn');
  commentBtn.addEventListener('click', () => handleCommentPost(post.id));
  
  const shareBtn = postCard.querySelector('.share-btn');
  shareBtn.addEventListener('click', () => handleSharePost(post.id));
  
  return postCard;
}

// تهيئة الفلاتر والبحث
function initFiltersAndSearch() {
  // البحث
  const searchInput = document.querySelector('.search-input');
  const searchBtn = document.querySelector('.search-btn');
  
  if (searchInput && searchBtn) {
    searchBtn.addEventListener('click', () => filterPosts());
    searchInput.addEventListener('keyup', (e) => {
      if (e.key === 'Enter') filterPosts();
    });
  }
  
  // فلاتر التصنيفات
  const categoryBtns = document.querySelectorAll('.category-btn');
  categoryBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      categoryBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter.type = btn.dataset.type;
      filterPosts();
    });
  });
}

// فلترة المنشورات
function filterPosts() {
  const searchInput = document.querySelector('.search-input');
  const searchText = searchInput ? searchInput.value.toLowerCase() : '';
  const posts = document.querySelectorAll('.post-card');
  
  posts.forEach(post => {
    const postType = post.dataset.type;
    const postLocation = post.dataset.location;
    const postText = post.querySelector('.post-text').textContent.toLowerCase();
    
    const typeMatch = !currentFilter.type || postType === currentFilter.type;
    const searchMatch = !searchText || postText.includes(searchText);
    
    if (typeMatch && searchMatch) {
      post.style.display = 'block';
    } else {
      post.style.display = 'none';
    }
  });
}

// التعامل مع الإعجاب على المنشور
function handleLikePost(postId) {
  if (!currentUserData) {
    alert('يرجى تسجيل الدخول لإبداء الإعجاب');
    return;
  }
  
  const postRef = ref(database, `posts/${postId}/likes/${currentUserData.uid}`);
  onValue(postRef, (snapshot) => {
    if (snapshot.exists()) {
      // إزالة الإعجاب إذا كان موجوداً
      remove(postRef);
    } else {
      // إضافة إعجاب جديد
      set(postRef, true);
    }
  }, { onlyOnce: true });
}

// التعامل مع التعليق على المنشور
function handleCommentPost(postId) {
  if (!currentUserData) {
    alert('يرجى تسجيل الدخول لإضافة تعليق');
    return;
  }
  
  const comment = prompt('أضف تعليقك:');
  if (comment && comment.trim() !== '') {
    const commentsRef = ref(database, `posts/${postId}/comments`);
    const newCommentRef = push(commentsRef);
    
    set(newCommentRef, {
      text: comment.trim(),
      author: currentUserData.uid,
      authorName: currentUserData.name || 'مستخدم تسريع',
      timestamp: Date.now()
    });
  }
}

// التعامل مع مشاركة المنشور
function handleSharePost(postId) {
  if (!currentUserData) {
    alert('يرجى تسجيل الدخول للمشاركة');
    return;
  }
  
  const postRef = ref(database, `posts/${postId}`);
  onValue(postRef, (snapshot) => {
    if (snapshot.exists()) {
      const postData = snapshot.val();
      const sharesCount = (postData.shares || 0) + 1;
      
      update(postRef, { shares: sharesCount });
      alert('تم مشاركة المنشور بنجاح!');
    }
  }, { onlyOnce: true });
}

// دالة لتنسيق الوقت المنقضي
function formatTimeAgo(timestamp) {
  if (!timestamp) return 'غير معروف';
  
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  if (hours < 24) return `منذ ${hours} ساعة`;
  if (days < 7) return `منذ ${days} يوم`;
  
  return new Date(timestamp).toLocaleDateString('ar-SA');
}

// وظائف مساعدة
function showLoading() {
  if (loadingOverlay) loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
  if (loadingOverlay) loadingOverlay.classList.add('hidden');
}