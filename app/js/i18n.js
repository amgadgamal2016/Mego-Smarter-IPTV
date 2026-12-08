/* Dina Smarter IPTV - interface language (English / العربية).
 * The screens are written in English. When Arabic is chosen, every text the app shows is swapped for its
 * Arabic version right before the TV draws it (a MutationObserver on #stage), and the layout is mirrored
 * (html dir="rtl"). Provider content (channel, movie, series and category names, plots) is never touched:
 * it sits in elements marked dir="auto" or in the classes listed in SKIP.
 * In English nothing here runs, so there is no cost at all. */
var I18n = (function () {
  'use strict';
  var lang = 'en';
  try { lang = JSON.parse(localStorage.getItem('mego.lang')) === 'ar' ? 'ar' : 'en'; } catch (e) { }
  var AR = lang === 'ar';

  /* ---------- exact texts ---------- */
  var D = {
    // home
    'LIVE TV': 'البث المباشر', 'MOVIES': 'الأفلام', 'SERIES': 'المسلسلات', 'Master Search': 'البحث الشامل',
    'Live with EPG': 'البث مع دليل البرامج', 'ACCOUNT': 'الحساب', 'FAVORITES': 'المفضلة',
    'New Episodes of Your Series': 'حلقات جديدة من مسلسلاتك', 'Unlimited': 'غير محدود', 'NEW': 'جديد',
    'YouTube': 'يوتيوب', 'Refresh': 'تحديث', 'Playlists': 'قوائم التشغيل', 'Settings': 'الإعدادات',
    // titles
    'TV GUIDE': 'دليل البرامج', 'MANAGE CATEGORIES': 'إدارة الأقسام', 'PLAYLISTS': 'قوائم التشغيل', 'SETTINGS': 'الإعدادات',
    'MASTER SEARCH': 'البحث الشامل',
    // browse
    'All Channels': 'كل القنوات', 'All': 'الكل', 'Favorites': 'المفضلة', 'Recently Watched': 'شوهدت مؤخراً',
    'Continue Watching': 'متابعة المشاهدة', 'Categories': 'الأقسام', 'Manage categories': 'إدارة الأقسام', 'Sort': 'ترتيب',
    'Search channels…': 'ابحث في القنوات…', 'Search movies…': 'ابحث في الأفلام…', 'Search series…': 'ابحث في المسلسلات…',
    'Watch': 'مشاهدة', 'Open': 'فتح', 'Favorite': 'مفضلة', 'Search here': 'بحث هنا', 'Default order': 'الترتيب الافتراضي',
    'Default': 'افتراضي', 'Latest added': 'أحدث إضافة', 'Latest': 'الأحدث', 'Recently updated': 'تم تحديثه مؤخراً', 'Updated': 'محدّث',
    'Top rated': 'الأعلى تقييماً', 'Release year (newest)': 'سنة الإصدار (الأحدث)', 'Year': 'السنة',
    'Name A → Z': 'الاسم أ ← ي', 'Name Z → A': 'الاسم ي ← أ', 'A → Z': 'أ ← ي', 'Z → A': 'ي ← أ',
    'Sort channels by': 'ترتيب القنوات حسب', 'Sort movies by': 'ترتيب الأفلام حسب', 'Sort series by': 'ترتيب المسلسلات حسب',
    'This category is locked': 'هذا القسم مقفل', 'Press OK to enter your PIN': 'اضغط OK لإدخال الرقم السري',
    'No favorites yet. Press the RED button on an item to add it.': 'لا توجد مفضلة بعد. اضغط الزر الأحمر على أي عنصر لإضافته.',
    'Nothing here yet.': 'لا يوجد شيء هنا بعد.', 'NOW': 'الآن', 'NEXT': 'التالي',
    'No program information for this channel': 'لا توجد معلومات برامج لهذه القناة',
    'Add an EPG link in Settings to see program info': 'أضف رابط دليل البرامج من الإعدادات لعرض البرامج',
    '★ Added to favorites': '★ أضيف إلى المفضلة', 'Removed from favorites': 'تمت الإزالة من المفضلة',
    // details
    'Director:': 'المخرج:', 'Cast:': 'الممثلون:', 'Play from start': 'تشغيل من البداية', 'Play': 'تشغيل',
    'In favorites': 'في المفضلة', 'Add to favorites': 'أضف إلى المفضلة', 'Watched': 'تمت المشاهدة', 'Mark as watched': 'تحديد كمُشاهد',
    'Marked as not watched': 'تم التحديد كغير مُشاهد', 'Marked as watched': 'تم التحديد كمُشاهد', '✓ Marked as watched': '✓ تم التحديد كمُشاهد',
    'Loading episodes…': 'جاري تحميل الحلقات…', 'Oldest first': 'الأقدم أولاً', 'Newest first': 'الأحدث أولاً', 'Grid': 'شبكة', 'List': 'قائمة',
    'Episodes: oldest first': 'الحلقات: الأقدم أولاً', 'Episodes: newest first': 'الحلقات: الأحدث أولاً',
    'Mark all seasons as watched': 'تحديد كل المواسم كمُشاهدة', 'Mark all seasons as not watched': 'تحديد كل المواسم كغير مُشاهدة',
    'Mark as not watched': 'تحديد كغير مُشاهد', 'Mark all before this as watched': 'تحديد كل ما قبلها كمُشاهد',
    'No episodes available.': 'لا توجد حلقات.',
    // manage categories
    'Live TV': 'البث المباشر', 'Movies': 'الأفلام', 'Series': 'المسلسلات',
    'Hidden categories disappear everywhere (menu, All, search, home). Locked ones need your PIN.': 'الأقسام المخفية تختفي من كل مكان (القائمة، الكل، البحث، الرئيسية). والمقفلة تحتاج الرقم السري.',
    'Options': 'خيارات', 'Hide / show': 'إخفاء / إظهار', 'Move': 'نقل', 'Lock / unlock': 'قفل / فتح', 'Hidden': 'مخفي', 'Locked': 'مقفل',
    '▲ ▼  Move': '▲ ▼  نقل', 'No categories in this section': 'لا توجد أقسام هنا', 'Category hidden': 'تم إخفاء القسم', 'Category shown': 'تم إظهار القسم',
    'Lock removed': 'تمت إزالة القفل', 'Category locked with your PIN': 'تم قفل القسم بالرقم السري', 'Order saved': 'تم حفظ الترتيب',
    'Category options': 'خيارات القسم', 'Move (Up / Down, then OK)': 'نقل (أعلى / أسفل ثم OK)', 'Move to top': 'نقل إلى الأعلى',
    'Show this category': 'إظهار هذا القسم', 'Hide this category': 'إخفاء هذا القسم', 'Remove PIN lock': 'إزالة القفل', 'Lock with PIN': 'قفل بالرقم السري',
    'Reset to provider order': 'العودة لترتيب المزود', 'Up / Down to move · OK to finish': 'أعلى / أسفل للنقل · OK للإنهاء', 'Moved to top': 'تم النقل إلى الأعلى',
    'Provider order restored': 'تمت استعادة ترتيب المزود',
    // guide
    'Earlier': 'السابق', 'Now': 'الآن', 'Later': 'اللاحق', 'Watch / details': 'مشاهدة / تفاصيل', 'No program information': 'لا توجد معلومات برامج',
    'No channels in this category.': 'لا توجد قنوات في هذا القسم.', 'Close': 'إغلاق', 'Category': 'القسم',
    'No EPG link set. Add one in Settings > Edit playlist to see programs.': 'لا يوجد رابط دليل برامج. أضفه من الإعدادات > تعديل القائمة.',
    'Loading TV guide…': 'جاري تحميل دليل البرامج…', 'TV guide updated': 'تم تحديث دليل البرامج',
    // favorites
    'Favorite Channels': 'القنوات المفضلة', 'Favorite Movies': 'الأفلام المفضلة', 'Favorite Series': 'المسلسلات المفضلة', 'No favorites yet': 'لا توجد مفضلة بعد',
    'Press the RED button on any channel, movie or series to add it here.': 'اضغط الزر الأحمر على أي قناة أو فيلم أو مسلسل لإضافته هنا.',
    'No longer in your playlist': 'لم يعد موجوداً في قائمتك', 'Episode no longer available': 'الحلقة لم تعد متاحة', 'Loading…': 'جاري التحميل…',
    'Removed from Continue Watching': 'تمت الإزالة من متابعة المشاهدة',
    // playlists
    'Open / options': 'فتح / خيارات', 'Add playlist': 'إضافة قائمة', 'Not loaded yet': 'لم يتم التحميل بعد', 'In use': 'قيد الاستخدام',
    'Xtream Codes login or M3U link': 'دخول Xtream Codes أو رابط M3U', 'Use this playlist': 'استخدام هذه القائمة', 'Refresh now': 'تحديث الآن',
    'Edit': 'تعديل', 'Remove': 'إزالة', 'Remove playlist': 'إزالة القائمة', 'Playlist removed': 'تمت إزالة القائمة', 'Playlist': 'قائمة التشغيل',
    'Playlist updated': 'تم تحديث القائمة', 'Updating playlist…': 'جاري تحديث القائمة…', 'Connecting…': 'جاري الاتصال…',
    // account
    'Username': 'اسم المستخدم', 'Max connections': 'أقصى عدد اتصالات', 'Trial account': 'حساب تجريبي', 'Yes': 'نعم', 'No': 'لا', 'Created': 'تاريخ الإنشاء',
    'Server': 'الخادم', 'Expiration': 'تاريخ الانتهاء', 'Playlist type': 'نوع القائمة', 'Live channels': 'القنوات المباشرة', 'Last updated': 'آخر تحديث',
    'TV guide (EPG)': 'دليل البرامج (EPG)', 'Loaded': 'تم التحميل', 'No EPG link': 'لا يوجد رابط دليل', 'Video engine': 'مشغل الفيديو',
    'Samsung AVPlay (native)': 'Samsung AVPlay (أصلي)', 'HTML5 (browser test mode)': 'HTML5 (وضع تجربة المتصفح)', 'App version': 'إصدار التطبيق',
    'Refresh playlist': 'تحديث القائمة', 'Edit playlist': 'تعديل القائمة', 'Active': 'نشط', 'Active · Saved on this TV': 'نشط · محفوظ على هذا التلفاز',
    // settings
    'Playlist name': 'اسم القائمة', 'Edit playlist login / link': 'تعديل بيانات الدخول / الرابط', 'Refresh playlist now': 'تحديث القائمة الآن',
    'Live stream format': 'صيغة البث المباشر', 'MPEG-TS (.ts) – recommended': 'MPEG-TS (.ts) – موصى به', 'Refresh TV guide (EPG) now': 'تحديث دليل البرامج الآن',
    'Add an EPG link first (Edit playlist)': 'أضف رابط دليل البرامج أولاً (تعديل القائمة)', 'Auto refresh playlist': 'تحديث القائمة تلقائياً',
    'Off': 'إيقاف', 'On': 'تشغيل', 'Every app start': 'عند كل تشغيل', 'Once a day': 'مرة يومياً', 'Default aspect ratio': 'أبعاد الصورة الافتراضية',
    'Auto': 'تلقائي', 'Original (fit)': 'الأصلي (ملاءمة)', 'Stretch to screen': 'تمديد لملء الشاشة', 'Zoom / crop': 'تكبير / قص',
    'Subtitle size': 'حجم الترجمة', 'Small': 'صغير', 'Medium': 'متوسط', 'Large': 'كبير', 'small': 'صغير', 'medium': 'متوسط', 'large': 'كبير',
    'Seek step (Left / Right)': 'خطوة التقديم (يمين / يسار)', 'Seek step': 'خطوة التقديم', 'Auto-play next episode': 'تشغيل الحلقة التالية تلقائياً',
    'Search keyboard language': 'لغة لوحة مفاتيح البحث', 'Hide · reorder · lock': 'إخفاء · ترتيب · قفل', 'Parental PIN': 'الرقم السري للرقابة',
    'Time format': 'تنسيق الوقت', '24-hour': '24 ساعة', '12-hour': '12 ساعة', 'Clear watch history': 'مسح سجل المشاهدة',
    'Clear history': 'مسح السجل', 'Remove Continue Watching and Recently Watched?': 'مسح متابعة المشاهدة وما شوهد مؤخراً؟', 'Clear': 'مسح',
    'History cleared': 'تم مسح السجل', 'Remove this playlist': 'إزالة هذه القائمة', 'About': 'حول التطبيق',
    'Dina Smarter IPTV 1.0.0 · Made for Samsung Smart TV': 'Dina Smarter IPTV 1.0.0 · مصمم لتلفزيونات سامسونج الذكية',
    'Change PIN': 'تغيير الرقم السري', 'Lock categories again now': 'إعادة قفل الأقسام الآن', 'Turn off PIN (locked categories open)': 'إيقاف الرقم السري (تفتح الأقسام المقفلة)',
    'Locked categories are locked again': 'تم قفل الأقسام مرة أخرى', 'Turn off PIN': 'إيقاف الرقم السري',
    'Locked categories will open without a PIN. Continue?': 'ستفتح الأقسام المقفلة بدون رقم سري. متابعة؟', 'Turn off': 'إيقاف', 'PIN turned off': 'تم إيقاف الرقم السري',
    'Interface language': 'لغة الواجهة', 'Mark as NEW for': 'مدة علامة "جديد"', 'Mark as NEW (movies & series)': 'مدة علامة "جديد" (أفلام ومسلسلات)',
    '12 hours': '12 ساعة', '1 day': 'يوم واحد', '2 days': 'يومان', '3 days': '3 أيام', '7 days': '7 أيام', '14 days': '14 يوماً',
    'Changing the language…': 'جاري تغيير اللغة…', 'Theme': 'المظهر', 'Theme changed': 'تم تغيير المظهر', 'Classic': 'كلاسيكي',
    'Ramadan': 'رمضان', 'Eid': 'العيد', 'Christmas': 'الكريسماس', 'Dark': 'داكن', 'Midnight Blue': 'أزرق ليلي', 'Emerald': 'زمردي', 'Royal Purple': 'بنفسجي ملكي', 'Burgundy': 'عنابي', 'Sunset': 'غروب الشمس', 'Aurora': 'الشفق القطبي',
    // search
    'Live Channels': 'القنوات المباشرة', 'Keyboard': 'لوحة المفاتيح', 'Recent searches': 'عمليات البحث الأخيرة', 'See all': 'عرض الكل',
    'Search channels, movies and series - عربي or English': 'ابحث في القنوات والأفلام والمسلسلات - عربي أو English',
    'Type a name in Arabic or English': 'اكتب الاسم بالعربية أو الإنجليزية',
    'Spelling mistakes, missing hamza and word order are handled for you': 'الأخطاء الإملائية والهمزات وترتيب الكلمات لا تهم',
    'Try fewer letters or another spelling': 'جرّب حروفاً أقل أو كتابة مختلفة',
    // setup
    'Your channels, movies and series.': 'قنواتك وأفلامك ومسلسلاتك.', 'All your playlists, saved on your TV.': 'كل قوائمك محفوظة على تلفازك.',
    'Add your playlist once – it stays saved': 'أضف قائمتك مرة واحدة – وتبقى محفوظة', 'Live TV, Movies, Series & TV Guide': 'بث مباشر وأفلام ومسلسلات ودليل برامج',
    'Favorites & Continue watching': 'المفضلة ومتابعة المشاهدة', 'Add your playlist': 'أضف قائمتك', 'Add another playlist': 'إضافة قائمة أخرى',
    'Server URL': 'رابط الخادم', 'Password': 'كلمة المرور', 'M3U playlist URL': 'رابط قائمة M3U', 'EPG (XMLTV) URL': 'رابط دليل البرامج (XMLTV)',
    'optional – used for the TV Guide': 'اختياري – لدليل البرامج', 'Save & Load': 'حفظ وتحميل', 'Try demo': 'تجربة', 'Cancel': 'إلغاء',
    'Tip: press OK on a field to open the TV keyboard.': 'نصيحة: اضغط OK على أي خانة لفتح لوحة المفاتيح.',
    'Please fill server, username and password': 'من فضلك أدخل الخادم واسم المستخدم وكلمة المرور', 'Please enter the M3U playlist URL': 'من فضلك أدخل رابط قائمة M3U',
    'Loading your playlist…': 'جاري تحميل قائمتك…', 'Signing in…': 'جاري تسجيل الدخول…', 'Downloading channels…': 'جاري تحميل القنوات…',
    'Downloading movies…': 'جاري تحميل الأفلام…', 'Downloading series…': 'جاري تحميل المسلسلات…', 'Saving on the TV…': 'جاري الحفظ على التلفاز…',
    'Wrong username or password': 'اسم المستخدم أو كلمة المرور غير صحيحة', 'Request timed out': 'انتهت مهلة الطلب',
    'Network error (check the link and your internet)': 'خطأ في الشبكة (تحقق من الرابط والإنترنت)', 'Server sent an invalid reply': 'رد غير صالح من الخادم',
    'YouTube app not found on this TV': 'تطبيق يوتيوب غير موجود على هذا التلفاز', 'Opening YouTube…': 'جاري فتح يوتيوب…',
    // modal / app
    'OK': 'موافق', 'Exit': 'خروج', 'Do you want to exit Dina Smarter IPTV?': 'هل تريد الخروج من Dina Smarter IPTV؟',
    'Enter PIN': 'أدخل الرقم السري', 'Enter your 4-digit PIN': 'أدخل الرقم السري المكون من 4 أرقام', 'Wrong PIN': 'رقم سري خاطئ', 'Create a PIN': 'إنشاء رقم سري',
    'Choose 4 digits': 'اختر 4 أرقام', 'Type the same 4 digits again': 'اكتب نفس الأرقام الأربعة مرة أخرى', 'The two PINs were different, try again': 'الرقمان مختلفان، حاول مرة أخرى',
    'PIN saved': 'تم حفظ الرقم السري',
    // keyboard
    'Space': 'مسافة', '✓  Done': '✓  تم', 'Results update as you type  ·  BACK to close': 'النتائج تتحدث أثناء الكتابة  ·  رجوع للإغلاق', 'Type to search': 'اكتب للبحث',
    // player
    'Prev': 'السابق', 'Pause': 'إيقاف مؤقت', 'Next': 'التالي', 'Channels': 'القنوات', 'Restart': 'من البداية', 'Prev Ep': 'الحلقة السابقة', 'Next Ep': 'الحلقة التالية',
    'Speed': 'السرعة', 'Audio': 'الصوت', 'Subtitles': 'الترجمة', 'Aspect': 'الأبعاد', 'Sleep': 'مؤقت النوم', 'Retry': 'إعادة المحاولة', 'Back': 'رجوع',
    'Next episode': 'الحلقة التالية', 'Play now': 'تشغيل الآن', 'Stream ended': 'انتهى البث', 'Playback error': 'خطأ في التشغيل',
    'This is the first one': 'هذا هو الأول', 'This is the last one': 'هذا هو الأخير', 'No alternative audio tracks': 'لا توجد مسارات صوت أخرى',
    'Audio track': 'مسار الصوت', 'Audio changed': 'تم تغيير الصوت', 'Could not change audio': 'تعذر تغيير الصوت', 'Subtitles (none in this stream)': 'الترجمة (غير متوفرة في هذا البث)',
    'Subtitles off': 'تم إيقاف الترجمة', 'Subtitles on': 'تم تشغيل الترجمة', 'Could not change subtitles': 'تعذر تغيير الترجمة', 'Aspect ratio': 'أبعاد الصورة',
    'Not supported for this stream': 'غير مدعوم لهذا البث', 'Playback speed': 'سرعة التشغيل', 'Speed not supported for this stream': 'السرعة غير مدعومة لهذا البث',
    'Sleep timer': 'مؤقت النوم', 'Sleep timer: playback stopped': 'مؤقت النوم: تم إيقاف التشغيل', 'Sleep timer off': 'تم إيقاف مؤقت النوم',
    'Getting it ready…': 'جاري التجهيز…', 'English': 'الإنجليزية', 'Arabic': 'العربية', 'French': 'الفرنسية', 'German': 'الألمانية', 'Spanish': 'الإسبانية',
    'Italian': 'الإيطالية', 'Turkish': 'التركية', 'Unknown': 'غير معروف'
  };

  /* ---------- texts with numbers or names in them ---------- */
  var P = [
    [/^Expiration : (.+)$/, function (m) { return 'تاريخ الانتهاء : ' + t1(m[1]); }],
    [/^([\d,]+) channels$/, '$1 قناة'], [/^([\d,]+) movies$/, '$1 فيلم'], [/^([\d,]+) series$/, '$1 مسلسل'],
    [/^([\d,]+) episodes?$/, '$1 حلقة'], [/^([\d,]+) seasons?$/, '$1 مواسم'], [/^([\d,]+) seasons  ·  ([\d,]+) episodes?$/, '$1 مواسم  ·  $2 حلقة'],
    [/^([\d,]+) results?$/, '$1 نتيجة'], [/^\+(\d+) NEW$/, '+$1 جديد'], [/^(\d+) new episodes?$/, '$1 حلقة جديدة'],
    [/^Updated (.+)$/, function (m) { return 'تم التحديث ' + t1(m[1]); }], [/^today$/, 'اليوم'], [/^yesterday$/, 'أمس'], [/^(\d+) days ago$/, 'منذ $1 يوم'],
    [/^Sorted: (.+)$/, function (m) { return 'الترتيب: ' + t1(m[1]); }], [/^Search: (.+)$/, 'بحث: $1'],
    [/^No results for "(.*)"$/, 'لا توجد نتائج لـ "$1"'], [/^Unlock (.+)$/, 'فتح $1'],
    [/^Watched (.+) of (.+)$/, 'شاهدت $1 من $2'], [/^Resume (.+)$/, 'استئناف $1'], [/^Continue (S\d+E\d+)$/, 'متابعة $1'], [/^Play (S\d+E\d+)$/, 'تشغيل $1'],
    [/^Season (\d+)$/, 'الموسم $1'], [/^Episode (\d+)$/, 'الحلقة $1'], [/^Episode (\d+) · (.+)$/, 'الحلقة $1 · $2'],
    [/^Mark season (\d+) as watched$/, 'تحديد الموسم $1 كمُشاهد'], [/^Mark season (\d+) as not watched$/, 'تحديد الموسم $1 كغير مُشاهد'],
    [/^(.*)  ·  (.+) watched$/, '$1  ·  شاهدت $2'], [/^Could not load episodes: (.+)$/, function (m) { return 'تعذر تحميل الحلقات: ' + t1(m[1]); }],
    [/^Watch (.+) now$/, 'شاهد $1 الآن'], [/^Now: (.+)$/, 'الآن: $1'],
    [/^(.+)  \((\d+)\)$/, function (m) { return t1(m[1]) + '  (' + m[2] + ')'; }],
    [/^(.+)  in (\d+) categories$/, '$1  في $2 قسم'], [/^(.+)   \(active now: (\d+)\)$/, '$1   (متصل الآن: $2)'],
    [/^(.+) · Saved on this TV$/, function (m) { return t1(m[1]) + ' · محفوظ على هذا التلفاز'; }],
    [/^Expires (.+)$/, function (m) { return 'ينتهي ' + t1(m[1]); }], [/^([\d,]+) channels  ·  ([\d,]+) movies  ·  ([\d,]+) series$/, '$1 قناة  ·  $2 فيلم  ·  $3 مسلسل'],
    [/^Remove "(.+)" with its favorites and history from this TV\?$/, 'إزالة "$1" مع المفضلة والسجل من هذا التلفاز؟'],
    [/^Loaded ([\d,]+) channels, ([\d,]+) movies, ([\d,]+) series$/, 'تم تحميل $1 قناة و$2 فيلم و$3 مسلسل'],
    [/^Could not load playlist: (.+)$/, function (m) { return 'تعذر تحميل القائمة: ' + t1(m[1]); }],
    [/^Could not open playlist: (.+)$/, function (m) { return 'تعذر فتح القائمة: ' + t1(m[1]); }],
    [/^Update failed: (.+)$/, function (m) { return 'فشل التحديث: ' + t1(m[1]); }],
    [/^Opening (.+)…$/, 'جاري فتح $1…'], [/^Now using: (.+)$/, 'القائمة الحالية: $1'], [/^Playlist renamed to: (.+)$/, 'تمت إعادة التسمية إلى: $1'],
    [/^(.+)  \((\d+) saved\)$/, '$1  ($2 محفوظة)'], [/^(\d+) seconds$/, '$1 ثانية'], [/^(\d+) minutes$/, '$1 دقيقة'],
    [/^Showing the best (\d+) - type more letters to narrow down$/, 'عرض أفضل $1 - اكتب حروفاً أكثر لتضييق البحث'],
    [/^Connecting… \((\d+)\)$/, 'جاري الاتصال… ($1)'], [/^Starting in (\d+)s$/, 'يبدأ خلال $1 ث'],
    [/^Ends at (.+)   ·   (.+) left$/, function (m) { return 'ينتهي ' + m[1] + '   ·   متبقي ' + m[2]; }],
    [/^Channel (\d+) not found in this list$/, 'القناة $1 غير موجودة في هذه القائمة'], [/^Speed (.+)x$/, 'السرعة $1x'],
    [/^(.+)x \(Normal\)$/, '$1x (عادي)'], [/^Aspect: (.+)$/, function (m) { return 'الأبعاد: ' + t1(m[1]); }],
    [/^Subtitle size: (.+)$/, function (m) { return 'حجم الترجمة: ' + t1(m[1]); }], [/^Sleep timer \((\d+) min left\)$/, 'مؤقت النوم (متبقي $1 دقيقة)'],
    [/^Player will stop in (\d+) minutes$/, 'سيتوقف التشغيل خلال $1 دقيقة'], [/^Track (\d+)$/, 'مسار $1'], [/^Subtitle (\d+)$/, 'ترجمة $1'],
    [/^Could not open stream (.+)$/, 'تعذر فتح البث $1'], [/^Playback error: (.+)$/, 'خطأ في التشغيل: $1'], [/^HTTP (\d+)$/, 'خطأ HTTP $1'],
    [/^Episode (\d+)$/, 'الحلقة $1'], [/^NEW for (.+)$/, function (m) { return 'جديد لمدة ' + t1(m[1]); }],
    [/^Xtream Codes · (.+)$/, 'Xtream Codes · $1']
  ];

  function t1(s) {
    var v = D[s];
    if (v !== undefined) return v;
    for (var i = 0; i < P.length; i++) {
      var m = s.match(P[i][0]);
      if (m) return typeof P[i][1] === 'function' ? P[i][1](m) : s.replace(P[i][0], P[i][1]);
    }
    return s;
  }
  var LATIN = /[A-Za-z]/;
  /* translate one text (keeps the spaces around it) */
  function T(s) {
    if (!AR || !s || !LATIN.test(s)) return s;
    var a = s.match(/^\s*/)[0], b = s.match(/\s*$/)[0], core = s.slice(a.length, s.length - b.length);
    if (!core) return s;
    var r = t1(core);
    return r === core ? s : a + r + b;
  }

  /* ---------- provider category names: word glossary (Arabic only) ----------
     "Arabic Movies 2026" -> "أفلام عربية 2026": each known word is translated, and the words in front of a
     head noun (Movies, Series, Channels…) move after it, as Arabic puts the noun first.
     Unknown words (brands like Netflix, MBC, OSN) stay as they are. */
  var CW = {
    arabic: 'عربية', arab: 'عربية', english: 'إنجليزية', turkish: 'تركية', indian: 'هندية', asian: 'آسيوية', korean: 'كورية', koreaa: 'كورية',
    egyptian: 'مصرية', gulf: 'خليجية', lebanese: 'لبنانية', syrian: 'سورية', iraqi: 'عراقية', saudi: 'سعودية', tunisian: 'تونسية', kurdish: 'كردية',
    french: 'فرنسية', fernch: 'فرنسية', italian: 'إيطالية', spanish: 'إسبانية', ukrainian: 'أوكرانية', latin: 'لاتينية', soviet: 'سوفيتية', german: 'ألمانية',
    egypt: 'مصر', masr: 'مصر', eg: 'مصر', india: 'الهند', kuwait: 'الكويت', lebanon: 'لبنان', syria: 'سوريا', iraq: 'العراق', ksa: 'السعودية',
    tunisia: 'تونس', morocco: 'المغرب', libya: 'ليبيا', jordan: 'الأردن', yemen: 'اليمن', palestine: 'فلسطين', sudan: 'السودان', bahrain: 'البحرين',
    oman: 'عمان', qatar: 'قطر', algeria: 'الجزائر', emarat: 'الإمارات', uae: 'الإمارات', iran: 'إيران', france: 'فرنسا', germany: 'ألمانيا',
    italy: 'إيطاليا', spain: 'إسبانيا', england: 'إنجلترا', usa: 'أمريكا', america: 'أمريكا', canada: 'كندا', russia: 'روسيا', poland: 'بولندا',
    brazil: 'البرازيل', mexico: 'المكسيك', pakistan: 'باكستان', turkey: 'تركيا', netherlands: 'هولندا', belgium: 'بلجيكا', austria: 'النمسا',
    romania: 'رومانيا', albania: 'ألبانيا', bulgaria: 'بلغاريا', argentina: 'الأرجنتين', chile: 'تشيلي', suisse: 'سويسرا', africa: 'أفريقيا', afrcia: 'أفريقيا',
    movies: 'أفلام', movie: 'أفلام', films: 'أفلام', film: 'أفلام', aflam: 'أفلام', series: 'مسلسلات', salasl: 'مسلسلات', channels: 'قنوات', channel: 'قناة',
    songs: 'أغاني', music: 'موسيقى', cinema: 'سينما', news: 'أخبار', sports: 'رياضة', sport: 'رياضة', radio: 'راديو', cartoon: 'كرتون', cartoons: 'كرتون',
    plays: 'مسرحيات', masrhyat: 'مسرحيات', masrah: 'مسرحيات', masrh: 'مسرحيات', clip: 'كليبات', clips: 'كليبات', clib: 'كليبات', show: 'برامج', shows: 'برامج',
    kids: 'أطفال', kinder: 'أطفال', islamic: 'إسلامية', quran: 'القرآن', christian: 'مسيحية', ramadan: 'رمضان', classic: 'كلاسيكية', old: 'قديمة',
    dubbed: 'مدبلجة', subtitles: 'مترجمة', subtitled: 'مترجمة', entertainment: 'ترفيه', documentary: 'وثائقية', documentaries: 'وثائقية', live: 'مباشر',
    comedy: 'كوميدي', horror: 'رعب', action: 'أكشن', drama: 'دراما', romantic: 'رومانسية', romance: 'رومانسية', war: 'حرب', crime: 'جريمة', family: 'عائلية',
    anime: 'أنمي', animation: 'رسوم متحركة', mix: 'منوعات', multi: 'متعددة', education: 'تعليمية', medical: 'طبية', short: 'قصيرة', christmas: 'الكريسماس',
    oscar: 'الأوسكار', rare: 'نادرة', top: 'أفضل', tarab: 'طرب', rewayat: 'روايات', event: 'أحداث', events: 'أحداث', feed: 'بث', zaman: 'زمان',
    winter: 'الشتاء', snow: 'الثلج', boxing: 'ملاكمة', zombie: 'زومبي', robot: 'روبوت', shark: 'قرش', mafia: 'مافيا', prison: 'سجن', cowboy: 'كاوبوي',
    mummy: 'المومياء', dinosaur: 'ديناصورات', snakes: 'ثعابين', giants: 'عمالقة', snipers: 'قناصة', silent: 'صامتة', motivational: 'تحفيزية', kitchen: 'مطبخ',
    stars: 'نجوم', actors: 'ممثلين', womans: 'نساء', women: 'نساء', evenings: 'سهرات', monasabat: 'مناسبات', sound: 'صوت', tv: 'تلفزيون', religious: 'دينية',
    thriller: 'إثارة', adventure: 'مغامرات', fantasy: 'خيال', history: 'تاريخية', historical: 'تاريخية', biography: 'سيرة ذاتية', black: 'أبيض وأسود', time: 'زمان', audios: 'صوتيات', and: 'و', with: 'مع'
  };
  var CW_DROP = { the: 1, of: 1 };
  var CPHRASE = { 'box office': 'شباك التذاكر', 'science fiction': 'خيال علمي', 'sci fi': 'خيال علمي', 'world cup': 'كأس العالم', 'wourld cup': 'كأس العالم',
    'talk show': 'برامج حوارية', 'home video': 'فيديو منزلي', 'no sub': 'بدون ترجمة', 'on demand': 'حسب الطلب', 'quran kareem': 'القرآن الكريم',
    'bein sports': 'beIN SPORTS', 'bein sport': 'beIN SPORTS', 'watch it': 'Watch It', 'tv series': 'مسلسلات', 'multi audios': 'متعدد اللغات', 'tv shows': 'برامج' };
  /* head nouns pull the words in front of them behind; m = masculine singular (adjective loses its ة) */
  var CHEAD = { movies: 1, movie: 1, films: 1, film: 1, aflam: 1, series: 1, salasl: 1, channels: 1, channel: 1, songs: 1,
    sports: 2, sport: 2, music: 2, cinema: 2, news: 2, radio: 'm', cartoon: 'm', cartoons: 'm', plays: 1, masrhyat: 1, masrah: 1, masrh: 1, clip: 1, clips: 1, clib: 1, show: 1, shows: 1 };
  var catMemo = {};
  function cat(name) {
    if (!AR || !name || !LATIN.test(name)) return name;
    if (catMemo[name] != null) return catMemo[name];
    var raw = String(name).split(/\s+/), toks = [], hit = false;
    for (var i = 0; i < raw.length; i++) {
      var w = raw[i], lw = w.toLowerCase().replace(/[.,:;!]+$/, ''), two = i + 1 < raw.length ? lw + ' ' + raw[i + 1].toLowerCase() : '';
      if (two && CPHRASE[two]) { toks.push({ t: CPHRASE[two] }); hit = true; i++; continue; }
      if (CW_DROP[lw]) { hit = true; continue; }
      if (CW[lw]) { toks.push({ t: CW[lw], head: CHEAD[lw] }); hit = true; continue; }
      toks.push({ t: w, num: /^[\d\/+.-]+$/.test(w) });
    }
    if (!hit) return (catMemo[name] = name);
    /* the main noun: Movies / Series / Channels… win over Sports / Music / Cartoon…; the others act as plain words */
    var main = -1, best = 0;
    toks.forEach(function (k, j) { var r = k.head ? (/^(m|2)$/.test(String(k.head)) ? 1 : 2) : 0; if (r && r >= best) { best = r; main = j; } });
    var out = [], pend = [];
    toks.forEach(function (k, j) {
      if (j === main) {
        out.push(k.t);
        // the word next to the noun in English comes first after it in Arabic
        pend.reverse().forEach(function (p) { out.push(k.head === 'm' && /ية$/.test(p) ? p.slice(0, -1) : p); });
        pend = [];
      } else if (k.num) { out = out.concat(pend); pend = []; out.push(k.t); }
      else pend.push(k.t);
    });
    var masc = main >= 0 && toks[main].head === 'm';
    out = out.concat(pend.map(function (p) { return masc && /ية$/.test(p) ? p.slice(0, -1) : p; }));
    return (catMemo[name] = out.join(' ').replace(/\s+/g, ' ').trim());
  }

  /* ---------- live translation of whatever the app draws ---------- */
  var SKIP = '[dir="auto"],.card-title,.ch-name,.ch-now,.pv-name,.pv-ptitle,.pv-desc,.gp-t,.gi-title,.gi-desc,.dt-title,.dt-plot,' +
    '.pl-title,.nu-title,.epg-t,.epg-desc,.mc-name,.cat-name,.kb-rows,.kb-text,.brand,.ph span,.sr-chip:not(.clear) span,.pl-chitems';
  function skip(el) {
    // the fixed menu entries (All, Favorites, Manage…) use .cat-name without dir="auto": translate those
    if (el.classList && el.classList.contains('cat-name') && !el.hasAttribute('dir')) return false;
    return el.matches && el.matches(SKIP);
  }
  function walk(node) {
    if (node.nodeType === 3) { var v = node.nodeValue, r = T(v); if (r !== v) node.nodeValue = r; return; }
    if (node.nodeType !== 1) return;
    if (node.placeholder) { var p = T(node.placeholder); if (p !== node.placeholder) node.placeholder = p; }   // inputs are dir="auto" but their hint is ours
    if (skip(node)) return;
    if (node.title) { var ti = T(node.title); if (ti !== node.title) node.title = ti; }
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }
  function inSkipped(n) {
    for (var p = n.parentNode; p && p.nodeType === 1; p = p.parentNode) { if (skip(p)) return true; if (p.id === 'stage') return false; }
    return false;
  }
  function start() {
    if (!AR) return;
    var stage = document.getElementById('stage');
    walk(stage);
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'characterData') { if (!inSkipped(m.target)) walk(m.target); continue; }
        if (m.target.nodeType === 1 && skip(m.target)) continue;
        if (m.addedNodes.length && inSkipped(m.target)) continue;
        for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    }).observe(stage, { childList: true, subtree: true, characterData: true });
  }

  if (AR) {
    document.documentElement.setAttribute('dir', 'rtl');
    document.documentElement.setAttribute('lang', 'ar');
  }

  return { lang: lang, rtl: AR, T: T, cat: cat, start: start,
    /* the key that moves "forward" into content (right in English, left in Arabic) */
    fwd: AR ? 'left' : 'right', bwd: AR ? 'right' : 'left' };
})();
