import type { Locale } from './types';

export interface Phase1Dictionary {
  nav: {
    dashboard: string;
    profile: string;
    settings: string;
    security: string;
    favorites: string;
    history: string;
    accountMenu: string;
  };
  dashboard: {
    pageTitle: string;
    welcomePrefix: string;
    subtitle: string;
    totalProjects: string;
    totalImages: string;
    storageUsed: string;
    favoriteToolsCount: string;
    quickActionsTitle: string;
    createProjectCta: string;
    uploadImageCta: string;
    quickToolsTitle: string;
    recentProjectsTitle: string;
    recentImagesTitle: string;
    favoritesTitle: string;
    recentActivityTitle: string;
    viewAll: string;
    emptyProjects: string;
    emptyImages: string;
    emptyFavorites: string;
    emptyActivity: string;
    schemaPendingNotice: string;
    verifyEmailReminder: string;
    manageSecurity: string;
    retryButton: string;
    loadError: string;
  };
  profile: {
    pageTitle: string;
    subtitle: string;
    avatarSectionTitle: string;
    uploadAvatar: string;
    uploadingAvatar: string;
    removeAvatar: string;
    avatarHint: string;
    avatarStorageUnavailable: string;
    fullNameLabel: string;
    displayNameLabel: string;
    emailLabel: string;
    emailVerifiedBadge: string;
    emailUnverifiedBadge: string;
    accountCreatedLabel: string;
    preferredLanguageLabel: string;
    preferredThemeLabel: string;
    themeSystem: string;
    themeLight: string;
    themeDark: string;
    bioLabel: string;
    bioPlaceholder: string;
    countryLabel: string;
    countryPlaceholder: string;
    saveChanges: string;
    savingChanges: string;
    savedToast: string;
    avatarUpdatedToast: string;
    avatarRemovedToast: string;
    loadError: string;
  };
  settings: {
    pageTitle: string;
    subtitle: string;
    profileCardTitle: string;
    profileCardBody: string;
    openProfile: string;
    securityCardTitle: string;
    securityCardBody: string;
    openSecurity: string;
    preferencesTitle: string;
    languageLabel: string;
    themeLabel: string;
    privacyCardTitle: string;
    privacyCardBody: string;
    openCookies: string;
  };
  security: {
    pageTitle: string;
    subtitle: string;
    emailStatusTitle: string;
    verifiedLabel: string;
    unverifiedLabel: string;
    resendVerification: string;
    resendingVerification: string;
    verificationSent: string;
    changePasswordTitle: string;
    currentPasswordLabel: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    passwordMismatch: string;
    passwordTooShort: string;
    strengthLabel: string;
    strengthWeak: string;
    strengthFair: string;
    strengthGood: string;
    strengthStrong: string;
    updatePasswordButton: string;
    updatingPasswordButton: string;
    passwordUpdatedToast: string;
    forgotPasswordHint: string;
    sendResetEmailButton: string;
    resetEmailSentToast: string;
    sessionsTitle: string;
    sessionsSubtitle: string;
    currentDeviceBadge: string;
    revokeSessionButton: string;
    signOutCurrentDevice: string;
    signOutOtherDevices: string;
    otherSessionsRevokedToast: string;
    noSessionsFound: string;
    unknownDevice: string;
    dangerZoneTitle: string;
    dangerZoneBody: string;
    deleteAccountButton: string;
    deleteModalTitle: string;
    deleteModalBody: string;
    deleteConfirmLabel: string;
    deleteConfirmPlaceholder: string;
    deleteConfirmButton: string;
    deletingAccountButton: string;
    reauthRequiredNotice: string;
    showPassword: string;
    hidePassword: string;
  };
  favorites: {
    pageTitle: string;
    subtitle: string;
    searchPlaceholder: string;
    emptyTitle: string;
    emptyBody: string;
    browseToolsCta: string;
    removeFavorite: string;
    addFavorite: string;
    favoritedLabel: string;
    signInPrompt: string;
    openTool: string;
    noMatches: string;
  };
  history: {
    pageTitle: string;
    subtitle: string;
    privacyBanner: string;
    emptyTitle: string;
    emptyBody: string;
    clearAllButton: string;
    clearConfirmTitle: string;
    clearConfirmBody: string;
    clearingButton: string;
    removeEntry: string;
    usageCountLabel: string;
    lastUsedLabel: string;
    openTool: string;
  };
  library: {
    searchProjectsPlaceholder: string;
    searchImagesPlaceholder: string;
    sortLabel: string;
    sortNewest: string;
    sortOldest: string;
    sortName: string;
    viewGrid: string;
    viewList: string;
    duplicate: string;
    duplicating: string;
    selectAll: string;
    clearSelection: string;
    selectedCount: string;
    bulkDelete: string;
    bulkDeleteConfirmTitle: string;
    bulkDeleteConfirmBody: string;
    loadMore: string;
    loadingMore: string;
    previewImage: string;
    downloadImage: string;
    closePreview: string;
    fileInfoLabel: string;
    retryLoad: string;
    showingCount: string;
    storageSummary: string;
  };
  editorV2: {
    tabTransform: string;
    tabAdjust: string;
    tabCanvas: string;
    flipHorizontal: string;
    flipVertical: string;
    customAngleLabel: string;
    edgeBehaviorLabel: string;
    edgeExpand: string;
    edgeCrop: string;
    resetAngle: string;
    brightness: string;
    contrast: string;
    saturation: string;
    grayscale: string;
    sepia: string;
    blur: string;
    sharpen: string;
    resetControl: string;
    resetAllAdjustments: string;
    adjustHint: string;
    canvasHint: string;
    cornerRadius: string;
    backgroundColor: string;
    transparentBackground: string;
    transparentJpegHint: string;
    canvasExpansionLabel: string;
    padTop: string;
    padRight: string;
    padBottom: string;
    padLeft: string;
    uniformPadPreset: string;
    resetCanvas: string;
    zoomIn: string;
    zoomOut: string;
    fitToScreen: string;
    compareBeforeAfter: string;
    beforeLabel: string;
    afterLabel: string;
    enterFullscreen: string;
    exitFullscreen: string;
    unsavedModalTitle: string;
    unsavedModalBody: string;
    unsavedStayButton: string;
    unsavedDiscardButton: string;
  };
  errors: {
    routeErrorTitle: string;
    routeErrorBody: string;
    tryAgain: string;
    goHome: string;
    offlineTitle: string;
    offlineBody: string;
    sessionExpiredTitle: string;
    sessionExpiredBody: string;
    signInAgain: string;
    loadingLabel: string;
  };
}

const enPhase1: Phase1Dictionary = {
  nav: {
    dashboard: 'Dashboard',
    profile: 'Profile',
    settings: 'Settings',
    security: 'Security',
    favorites: 'Favorites',
    history: 'History',
    accountMenu: 'Account menu',
  },
  dashboard: {
    pageTitle: 'Account Dashboard',
    welcomePrefix: 'Welcome back,',
    subtitle: 'Manage your saved editor projects, private images, favorite tools, and account preferences.',
    totalProjects: 'Saved Projects',
    totalImages: 'Stored Images',
    storageUsed: 'Storage Used',
    favoriteToolsCount: 'Favorite Tools',
    quickActionsTitle: 'Quick Actions',
    createProjectCta: 'Create New Project',
    uploadImageCta: 'Upload Image',
    quickToolsTitle: 'Quick Access Tools',
    recentProjectsTitle: 'Recent Projects',
    recentImagesTitle: 'Recent Images',
    favoritesTitle: 'Favorite Tools',
    recentActivityTitle: 'Recent Tool Activity',
    viewAll: 'View all',
    emptyProjects: 'No saved projects yet. Open the Photo Editor to create your first editable project.',
    emptyImages: 'No stored images yet. Upload an image to your private library to reuse it across projects.',
    emptyFavorites: 'Star any of our 58 image tools to keep them pinned here for one-click access.',
    emptyActivity: 'Tools you open while signed in appear here (only tool names and timestamps are stored—never your image files).',
    schemaPendingNotice: 'Some account tables are awaiting database migration. Core projects and images remain available.',
    verifyEmailReminder: 'Your email address is not verified yet. Verify it in Security settings to protect account recovery.',
    manageSecurity: 'Manage security',
    retryButton: 'Try again',
    loadError: 'Could not load your dashboard right now. Please try again.',
  },
  profile: {
    pageTitle: 'Profile Settings',
    subtitle: 'Update your personal details, avatar, and default language or theme preferences.',
    avatarSectionTitle: 'Profile Picture',
    uploadAvatar: 'Upload picture',
    uploadingAvatar: 'Uploading...',
    removeAvatar: 'Remove picture',
    avatarHint: 'JPEG, PNG, or WebP up to 4 MB (max 2048 × 2048 px).',
    avatarStorageUnavailable: 'Private cloud image storage is currently unavailable on this storage plan. Your initials avatar is displayed automatically.',
    fullNameLabel: 'Full name',
    displayNameLabel: 'Display name',
    emailLabel: 'Email address',
    emailVerifiedBadge: 'Verified',
    emailUnverifiedBadge: 'Not verified',
    accountCreatedLabel: 'Member since',
    preferredLanguageLabel: 'Preferred language',
    preferredThemeLabel: 'Preferred theme',
    themeSystem: 'System default',
    themeLight: 'Light',
    themeDark: 'Dark',
    bioLabel: 'Short biography',
    bioPlaceholder: 'A brief description about yourself or your image workflow...',
    countryLabel: 'Country / Region',
    countryPlaceholder: 'e.g., United States, Spain, Mexico',
    saveChanges: 'Save changes',
    savingChanges: 'Saving...',
    savedToast: 'Profile changes saved.',
    avatarUpdatedToast: 'Profile picture updated.',
    avatarRemovedToast: 'Profile picture removed.',
    loadError: 'Could not load profile details right now.',
  },
  settings: {
    pageTitle: 'Account Settings',
    subtitle: 'Configure your ZunifyImage profile, security controls, and browsing preferences.',
    profileCardTitle: 'Profile & Display Preferences',
    profileCardBody: 'Edit your name, bio, avatar, preferred language, and light/dark theme defaults.',
    openProfile: 'Open profile',
    securityCardTitle: 'Security, Password & Sessions',
    securityCardBody: 'Update your password, check email verification, manage active devices, or delete your account.',
    openSecurity: 'Open security settings',
    preferencesTitle: 'Quick Preferences',
    languageLabel: 'Interface language',
    themeLabel: 'Appearance theme',
    privacyCardTitle: 'Cookie & Ad Preferences',
    privacyCardBody: 'Review public page advertising consent settings. Personal account pages and editors never load ad scripts.',
    openCookies: 'Manage cookie preferences',
  },
  security: {
    pageTitle: 'Security & Password',
    subtitle: 'Manage your password, email verification, active sessions, and account removal.',
    emailStatusTitle: 'Email Verification',
    verifiedLabel: 'Your email address is verified.',
    unverifiedLabel: 'Your email address has not been verified yet.',
    resendVerification: 'Resend verification email',
    resendingVerification: 'Sending...',
    verificationSent: 'Verification email sent. Check your inbox and spam folder.',
    changePasswordTitle: 'Change Password',
    currentPasswordLabel: 'Current password',
    newPasswordLabel: 'New password',
    confirmPasswordLabel: 'Confirm new password',
    passwordMismatch: 'New password and confirmation do not match.',
    passwordTooShort: 'Password must be at least 8 characters long.',
    strengthLabel: 'Password strength',
    strengthWeak: 'Weak',
    strengthFair: 'Fair',
    strengthGood: 'Good',
    strengthStrong: 'Strong',
    updatePasswordButton: 'Update password',
    updatingPasswordButton: 'Updating...',
    passwordUpdatedToast: 'Password updated successfully.',
    forgotPasswordHint: 'Forgot your current password? Send a secure reset link to your account email.',
    sendResetEmailButton: 'Send password reset email',
    resetEmailSentToast: 'Password reset email sent.',
    sessionsTitle: 'Active Sessions & Devices',
    sessionsSubtitle: 'Review signed-in sessions and sign out devices you no longer recognize.',
    currentDeviceBadge: 'Current session',
    revokeSessionButton: 'Sign out',
    signOutCurrentDevice: 'Sign out this device',
    signOutOtherDevices: 'Sign out all other devices',
    otherSessionsRevokedToast: 'All other active sessions have been signed out.',
    noSessionsFound: 'No additional sessions reported.',
    unknownDevice: 'Browser session',
    dangerZoneTitle: 'Delete Account',
    dangerZoneBody: 'Permanently delete your ZunifyImage account, all saved projects, stored images, profile details, favorites, and tool history. This action cannot be undone.',
    deleteAccountButton: 'Delete my account',
    deleteModalTitle: 'Confirm permanent account deletion',
    deleteModalBody: 'All saved projects, private images, profile data, favorites, and history will be permanently removed.',
    deleteConfirmLabel: 'Type DELETE to confirm',
    deleteConfirmPlaceholder: 'DELETE',
    deleteConfirmButton: 'Permanently delete account',
    deletingAccountButton: 'Deleting account...',
    reauthRequiredNotice: 'For security, please sign out and sign back in right before deleting your account.',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
  favorites: {
    pageTitle: 'Favorite Tools',
    subtitle: 'Quick access to the ZunifyImage tools you starred.',
    searchPlaceholder: 'Filter your favorite tools...',
    emptyTitle: 'No favorite tools yet',
    emptyBody: 'Open any of our 58 tools or browse the directory and click the star icon to save favorites here.',
    browseToolsCta: 'Browse all 58 tools',
    removeFavorite: 'Remove favorite',
    addFavorite: 'Add to favorites',
    favoritedLabel: 'Favorited',
    signInPrompt: 'Sign in to save favorite tools',
    openTool: 'Open tool',
    noMatches: 'No favorite tools match your filter.',
  },
  history: {
    pageTitle: 'Recent Tool History',
    subtitle: 'Jump back into the tools you used recently.',
    privacyBanner: 'Privacy guarantee: History stores only the tool name, usage count, and timestamp. Image files, filenames, EXIF metadata, and document contents are never recorded.',
    emptyTitle: 'No recent tool activity yet',
    emptyBody: 'When you use image tools while signed in, they will appear here for fast reopening.',
    clearAllButton: 'Clear all history',
    clearConfirmTitle: 'Clear tool history?',
    clearConfirmBody: 'This removes your recorded list of recently used tools. Your projects and images are not affected.',
    clearingButton: 'Clearing...',
    removeEntry: 'Remove',
    usageCountLabel: '{count} uses',
    lastUsedLabel: 'Last used',
    openTool: 'Open tool',
  },
  library: {
    searchProjectsPlaceholder: 'Search projects by name...',
    searchImagesPlaceholder: 'Search images by filename...',
    sortLabel: 'Sort by',
    sortNewest: 'Newest first',
    sortOldest: 'Oldest first',
    sortName: 'Name (A–Z)',
    viewGrid: 'Grid view',
    viewList: 'List view',
    duplicate: 'Duplicate',
    duplicating: 'Duplicating...',
    selectAll: 'Select all',
    clearSelection: 'Clear selection',
    selectedCount: '{count} selected',
    bulkDelete: 'Delete selected',
    bulkDeleteConfirmTitle: 'Delete {count} selected items?',
    bulkDeleteConfirmBody: 'This permanently deletes the selected items from your account.',
    loadMore: 'Load more',
    loadingMore: 'Loading...',
    previewImage: 'Preview',
    downloadImage: 'Download',
    closePreview: 'Close preview',
    fileInfoLabel: 'File details',
    retryLoad: 'Try again',
    showingCount: 'Showing {shown} of {total}',
    storageSummary: 'Total storage used: {size}',
  },
  editorV2: {
    tabTransform: 'Transform',
    tabAdjust: 'Adjust',
    tabCanvas: 'Canvas',
    flipHorizontal: 'Flip horizontal',
    flipVertical: 'Flip vertical',
    customAngleLabel: 'Custom rotation angle',
    edgeBehaviorLabel: 'Rotated corners',
    edgeExpand: 'Expand canvas',
    edgeCrop: 'Keep frame (crop)',
    resetAngle: 'Reset angle',
    brightness: 'Brightness',
    contrast: 'Contrast',
    saturation: 'Saturation',
    grayscale: 'Grayscale',
    sepia: 'Sepia',
    blur: 'Blur',
    sharpen: 'Sharpen',
    resetControl: 'Reset',
    resetAllAdjustments: 'Reset all adjustments',
    adjustHint: 'Fine-tune lighting, color, blur, and sharpening non-destructively. Each slider can be reset individually.',
    canvasHint: 'Add rounded corners, expand canvas margins, or choose a solid or transparent background.',
    cornerRadius: 'Rounded corners',
    backgroundColor: 'Background color',
    transparentBackground: 'Transparent background',
    transparentJpegHint: 'Transparency is preserved in PNG and WebP exports. JPEG exports automatically use the background color above.',
    canvasExpansionLabel: 'Canvas expansion (px)',
    padTop: 'Top',
    padRight: 'Right',
    padBottom: 'Bottom',
    padLeft: 'Left',
    uniformPadPreset: 'Add uniform border',
    resetCanvas: 'Reset canvas',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fitToScreen: 'Fit',
    compareBeforeAfter: 'Compare',
    beforeLabel: 'Before',
    afterLabel: 'After',
    enterFullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    unsavedModalTitle: 'You have unsaved edits',
    unsavedModalBody: 'Replacing this photo or leaving now will discard your unexported or unsaved edits.',
    unsavedStayButton: 'Keep editing',
    unsavedDiscardButton: 'Discard edits & continue',
  },
  errors: {
    routeErrorTitle: 'Something went wrong',
    routeErrorBody: 'We hit an unexpected issue while rendering this page. Your local files stay safe in your browser.',
    tryAgain: 'Try again',
    goHome: 'Return to homepage',
    offlineTitle: 'You are offline',
    offlineBody: 'Cloud accounts, projects, and uploads pause while offline. Local browser image tools continue working.',
    sessionExpiredTitle: 'Your session has expired',
    sessionExpiredBody: 'Please sign in again to access your private projects, images, and account settings.',
    signInAgain: 'Sign in again',
    loadingLabel: 'Loading...',
  },
};

const esPhase1: Phase1Dictionary = {
  nav: {
    dashboard: 'Panel',
    profile: 'Perfil',
    settings: 'Ajustes',
    security: 'Seguridad',
    favorites: 'Favoritos',
    history: 'Historial',
    accountMenu: 'Menú de cuenta',
  },
  dashboard: {
    pageTitle: 'Panel de cuenta',
    welcomePrefix: 'Bienvenido de nuevo,',
    subtitle: 'Administra tus proyectos guardados, imágenes privadas, herramientas favoritas y preferencias.',
    totalProjects: 'Proyectos guardados',
    totalImages: 'Imágenes guardadas',
    storageUsed: 'Almacenamiento usado',
    favoriteToolsCount: 'Herramientas favoritas',
    quickActionsTitle: 'Acciones rápidas',
    createProjectCta: 'Crear nuevo proyecto',
    uploadImageCta: 'Subir imagen',
    quickToolsTitle: 'Herramientas de acceso rápido',
    recentProjectsTitle: 'Proyectos recientes',
    recentImagesTitle: 'Imágenes recientes',
    favoritesTitle: 'Herramientas favoritas',
    recentActivityTitle: 'Actividad reciente',
    viewAll: 'Ver todo',
    emptyProjects: 'Aún no tienes proyectos guardados. Abre el Editor de fotos para crear el primero.',
    emptyImages: 'Aún no tienes imágenes guardadas. Sube una imagen a tu biblioteca privada para reutilizarla.',
    emptyFavorites: 'Marca con estrella cualquiera de nuestras 58 herramientas para tenerlas fijadas aquí.',
    emptyActivity: 'Las herramientas que uses con sesión iniciada aparecerán aquí (solo se guarda el nombre y fecha, nunca tus archivos).',
    schemaPendingNotice: 'Algunas tablas de cuenta esperan migración de base de datos. Tus proyectos e imágenes principales siguen disponibles.',
    verifyEmailReminder: 'Tu correo electrónico aún no está verificado. Verifícalo en Seguridad para proteger tu cuenta.',
    manageSecurity: 'Ir a seguridad',
    retryButton: 'Reintentar',
    loadError: 'No se pudo cargar tu panel en este momento. Inténtalo de nuevo.',
  },
  profile: {
    pageTitle: 'Configuración de perfil',
    subtitle: 'Actualiza tus datos personales, foto de perfil y preferencias de idioma o tema.',
    avatarSectionTitle: 'Foto de perfil',
    uploadAvatar: 'Subir foto',
    uploadingAvatar: 'Subiendo...',
    removeAvatar: 'Quitar foto',
    avatarHint: 'JPEG, PNG o WebP hasta 4 MB (máx. 2048 × 2048 px).',
    avatarStorageUnavailable: 'El almacenamiento privado de imágenes no está disponible en el plan actual. Se mostrará automáticamente tu avatar con iniciales.',
    fullNameLabel: 'Nombre completo',
    displayNameLabel: 'Nombre visible',
    emailLabel: 'Correo electrónico',
    emailVerifiedBadge: 'Verificado',
    emailUnverifiedBadge: 'Sin verificar',
    accountCreatedLabel: 'Miembro desde',
    preferredLanguageLabel: 'Idioma preferido',
    preferredThemeLabel: 'Tema preferido',
    themeSystem: 'Predeterminado del sistema',
    themeLight: 'Claro',
    themeDark: 'Oscuro',
    bioLabel: 'Biografía breve',
    bioPlaceholder: 'Cuéntanos brevemente sobre ti o tu flujo de edición de imágenes...',
    countryLabel: 'País / Región',
    countryPlaceholder: 'ej. España, México, Estados Unidos',
    saveChanges: 'Guardar cambios',
    savingChanges: 'Guardando...',
    savedToast: 'Cambios de perfil guardados.',
    avatarUpdatedToast: 'Foto de perfil actualizada.',
    avatarRemovedToast: 'Foto de perfil eliminada.',
    loadError: 'No se pudo cargar tu perfil en este momento.',
  },
  settings: {
    pageTitle: 'Ajustes de cuenta',
    subtitle: 'Configura tu perfil de ZunifyImage, controles de seguridad y preferencias de navegación.',
    profileCardTitle: 'Perfil y preferencias visuales',
    profileCardBody: 'Edita tu nombre, biografía, avatar, idioma preferido y tema claro u oscuro.',
    openProfile: 'Abrir perfil',
    securityCardTitle: 'Seguridad, contraseña y sesiones',
    securityCardBody: 'Cambia tu contraseña, verifica tu correo, administra dispositivos activos o elimina tu cuenta.',
    openSecurity: 'Abrir seguridad',
    preferencesTitle: 'Preferencias rápidas',
    languageLabel: 'Idioma de la interfaz',
    themeLabel: 'Tema visual',
    privacyCardTitle: 'Preferencias de cookies y anuncios',
    privacyCardBody: 'Revisa el consentimiento publicitario de páginas públicas. Las páginas de cuenta y el editor nunca cargan scripts de anuncios.',
    openCookies: 'Administrar cookies',
  },
  security: {
    pageTitle: 'Seguridad y contraseña',
    subtitle: 'Administra tu contraseña, verificación de correo, sesiones activas y eliminación de cuenta.',
    emailStatusTitle: 'Verificación de correo',
    verifiedLabel: 'Tu correo electrónico está verificado.',
    unverifiedLabel: 'Tu correo electrónico aún no ha sido verificado.',
    resendVerification: 'Reenviar correo de verificación',
    resendingVerification: 'Enviando...',
    verificationSent: 'Correo de verificación enviado. Revisa tu bandeja de entrada y correo no deseado.',
    changePasswordTitle: 'Cambiar contraseña',
    currentPasswordLabel: 'Contraseña actual',
    newPasswordLabel: 'Nueva contraseña',
    confirmPasswordLabel: 'Confirmar nueva contraseña',
    passwordMismatch: 'La nueva contraseña y la confirmación no coinciden.',
    passwordTooShort: 'La contraseña debe tener al menos 8 caracteres.',
    strengthLabel: 'Seguridad de la contraseña',
    strengthWeak: 'Débil',
    strengthFair: 'Regular',
    strengthGood: 'Buena',
    strengthStrong: 'Fuerte',
    updatePasswordButton: 'Actualizar contraseña',
    updatingPasswordButton: 'Actualizando...',
    passwordUpdatedToast: 'Contraseña actualizada correctamente.',
    forgotPasswordHint: '¿Olvidaste tu contraseña actual? Envía un enlace seguro de restablecimiento a tu correo.',
    sendResetEmailButton: 'Enviar correo de restablecimiento',
    resetEmailSentToast: 'Correo de restablecimiento enviado.',
    sessionsTitle: 'Sesiones y dispositivos activos',
    sessionsSubtitle: 'Revisa tus sesiones activas y cierra sesión en dispositivos que no reconozcas.',
    currentDeviceBadge: 'Sesión actual',
    revokeSessionButton: 'Cerrar sesión',
    signOutCurrentDevice: 'Cerrar sesión en este dispositivo',
    signOutOtherDevices: 'Cerrar sesión en otros dispositivos',
    otherSessionsRevokedToast: 'Se cerró sesión en todos los demás dispositivos.',
    noSessionsFound: 'No se encontraron sesiones adicionales.',
    unknownDevice: 'Sesión de navegador',
    dangerZoneTitle: 'Eliminar cuenta',
    dangerZoneBody: 'Elimina permanentemente tu cuenta de ZunifyImage, todos los proyectos guardados, imágenes almacenadas, perfil, favoritos e historial. Esta acción no se puede deshacer.',
    deleteAccountButton: 'Eliminar mi cuenta',
    deleteModalTitle: 'Confirmar eliminación permanente de cuenta',
    deleteModalBody: 'Todos los proyectos guardados, imágenes privadas, datos de perfil, favoritos e historial se eliminarán permanentemente.',
    deleteConfirmLabel: 'Escribe DELETE para confirmar',
    deleteConfirmPlaceholder: 'DELETE',
    deleteConfirmButton: 'Eliminar cuenta permanentemente',
    deletingAccountButton: 'Eliminando cuenta...',
    reauthRequiredNotice: 'Por seguridad, cierra sesión e inicia sesión de nuevo justo antes de eliminar tu cuenta.',
    showPassword: 'Mostrar contraseña',
    hidePassword: 'Ocultar contraseña',
  },
  favorites: {
    pageTitle: 'Herramientas favoritas',
    subtitle: 'Acceso rápido a las herramientas de ZunifyImage que marcaste.',
    searchPlaceholder: 'Filtrar tus herramientas favoritas...',
    emptyTitle: 'Aún no tienes herramientas favoritas',
    emptyBody: 'Abre cualquiera de nuestras 58 herramientas o el directorio y pulsa la estrella para guardarla aquí.',
    browseToolsCta: 'Explorar las 58 herramientas',
    removeFavorite: 'Quitar de favoritos',
    addFavorite: 'Añadir a favoritos',
    favoritedLabel: 'En favoritos',
    signInPrompt: 'Inicia sesión para guardar favoritos',
    openTool: 'Abrir herramienta',
    noMatches: 'Ninguna herramienta favorita coincide con tu búsqueda.',
  },
  history: {
    pageTitle: 'Historial reciente de herramientas',
    subtitle: 'Vuelve rápidamente a las herramientas que usaste hace poco.',
    privacyBanner: 'Garantía de privacidad: El historial guarda únicamente el nombre de la herramienta, el contador de uso y la fecha. Nunca se guardan imágenes, nombres de archivo, metadatos EXIF ni contenido.',
    emptyTitle: 'Sin actividad reciente todavía',
    emptyBody: 'Cuando uses herramientas de imagen con tu sesión iniciada, aparecerán aquí para abrirlas de nuevo.',
    clearAllButton: 'Borrar todo el historial',
    clearConfirmTitle: '¿Borrar historial de herramientas?',
    clearConfirmBody: 'Esto elimina tu lista de herramientas usadas recientemente. Tus proyectos e imágenes no se ven afectados.',
    clearingButton: 'Borrando...',
    removeEntry: 'Quitar',
    usageCountLabel: '{count} usos',
    lastUsedLabel: 'Último uso',
    openTool: 'Abrir herramienta',
  },
  library: {
    searchProjectsPlaceholder: 'Buscar proyectos por nombre...',
    searchImagesPlaceholder: 'Buscar imágenes por nombre de archivo...',
    sortLabel: 'Ordenar por',
    sortNewest: 'Más recientes',
    sortOldest: 'Más antiguos',
    sortName: 'Nombre (A–Z)',
    viewGrid: 'Cuadrícula',
    viewList: 'Lista',
    duplicate: 'Duplicar',
    duplicating: 'Duplicando...',
    selectAll: 'Seleccionar todo',
    clearSelection: 'Limpiar selección',
    selectedCount: '{count} seleccionados',
    bulkDelete: 'Eliminar seleccionados',
    bulkDeleteConfirmTitle: '¿Eliminar {count} elementos seleccionados?',
    bulkDeleteConfirmBody: 'Esto elimina permanentemente los elementos seleccionados de tu cuenta.',
    loadMore: 'Cargar más',
    loadingMore: 'Cargando...',
    previewImage: 'Vista previa',
    downloadImage: 'Descargar',
    closePreview: 'Cerrar vista previa',
    fileInfoLabel: 'Información del archivo',
    retryLoad: 'Reintentar',
    showingCount: 'Mostrando {shown} de {total}',
    storageSummary: 'Almacenamiento usado: {size}',
  },
  editorV2: {
    tabTransform: 'Transformar',
    tabAdjust: 'Ajustar',
    tabCanvas: 'Lienzo',
    flipHorizontal: 'Voltear horizontal',
    flipVertical: 'Voltear vertical',
    customAngleLabel: 'Rotación personalizada',
    edgeBehaviorLabel: 'Esquinas al rotar',
    edgeExpand: 'Expandir lienzo',
    edgeCrop: 'Mantener marco (recortar)',
    resetAngle: 'Restablecer ángulo',
    brightness: 'Brillo',
    contrast: 'Contraste',
    saturation: 'Saturación',
    grayscale: 'Escala de grises',
    sepia: 'Sepia',
    blur: 'Desenfoque',
    sharpen: 'Nitidez',
    resetControl: 'Restablecer',
    resetAllAdjustments: 'Restablecer todos los ajustes',
    adjustHint: 'Ajusta iluminación, color, desenfoque y nitidez de forma no destructiva. Cada control se puede restablecer por separado.',
    canvasHint: 'Agrega esquinas redondeadas, expande los márgenes del lienzo o elige fondo sólido o transparente.',
    cornerRadius: 'Esquinas redondeadas',
    backgroundColor: 'Color de fondo',
    transparentBackground: 'Fondo transparente',
    transparentJpegHint: 'La transparencia se conserva al exportar en PNG y WebP. Al exportar en JPEG se usará el color de fondo seleccionado.',
    canvasExpansionLabel: 'Expansión del lienzo (px)',
    padTop: 'Arriba',
    padRight: 'Derecha',
    padBottom: 'Abajo',
    padLeft: 'Izquierda',
    uniformPadPreset: 'Borde uniforme',
    resetCanvas: 'Restablecer lienzo',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    fitToScreen: 'Ajustar',
    compareBeforeAfter: 'Comparar',
    beforeLabel: 'Antes',
    afterLabel: 'Después',
    enterFullscreen: 'Pantalla completa',
    exitFullscreen: 'Salir de pantalla completa',
    unsavedModalTitle: 'Tienes cambios sin guardar',
    unsavedModalBody: 'Si reemplazas la foto o sales ahora, perderás las ediciones que no hayas guardado o exportado.',
    unsavedStayButton: 'Seguir editando',
    unsavedDiscardButton: 'Descartar cambios y continuar',
  },
  errors: {
    routeErrorTitle: 'Algo salió mal',
    routeErrorBody: 'Ocurrió un problema inesperado al mostrar esta página. Tus archivos locales siguen seguros en tu navegador.',
    tryAgain: 'Intentar de nuevo',
    goHome: 'Volver al inicio',
    offlineTitle: 'Sin conexión a internet',
    offlineBody: 'Las cuentas, proyectos y subidas en la nube se pausan sin conexión. Las herramientas locales siguen funcionando.',
    sessionExpiredTitle: 'Tu sesión ha caducado',
    sessionExpiredBody: 'Inicia sesión nuevamente para acceder a tus proyectos privados, imágenes y configuración.',
    signInAgain: 'Iniciar sesión de nuevo',
    loadingLabel: 'Cargando...',
  },
};

export function getPhase1Dictionary(locale: Locale): Phase1Dictionary {
  return locale === 'es' ? esPhase1 : enPhase1;
}
