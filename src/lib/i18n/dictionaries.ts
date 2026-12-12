import type { Locale } from './types';
import type { ToolCategory } from '@/lib/tools/types';

export interface Dictionary {
  localeName: string;
  otherLocaleName: string;
  otherLocaleCode: Locale;
  nav: {
    tools: string;
    guides: string;
    about: string;
    contact: string;
    privacy: string;
    terms: string;
    cookies: string;
    skipToContent: string;
    themeLight: string;
    themeDark: string;
    switchTheme: string;
    switchLanguage: string;
    openMenu: string;
    closeMenu: string;
    signIn: string;
    createAccount: string;
    myProjects: string;
    myImages: string;
    signOut: string;
  };
  home: {
    title: string;
    metaDescription: string;
    headline: string;
    subheadline: string;
    privacySummary: string;
    acceptedFormatsLabel: string;
    acceptedFormatsValue: string;
    primaryCta: string;
    entryPointsHeading: string;
    entryConvert: { title: string; desc: string; cta: string };
    entryCompress: { title: string; desc: string; cta: string };
    entryResize: { title: string; desc: string; cta: string };
    entryCrop: { title: string; desc: string; cta: string };
    entryEditor: { title: string; desc: string; cta: string };
    howItWorksHeading: string;
    howItWorksSteps: Array<{ step: string; title: string; desc: string }>;
    directoryHeading: string;
    directorySubheading: string;
    guidesHeading: string;
    guidesSubheading: string;
    viewAllGuides: string;
    viewAllTools: string;
    privacyGuaranteeTitle: string;
    privacyGuaranteePoints: string[];
  };
  directory: {
    pageTitle: string;
    metaDescription: string;
    heading: string;
    subheading: string;
    searchPlaceholder: string;
    searchLabel: string;
    clearSearch: string;
    allCategories: string;
    showingCount: string;
    noMatchesTitle: string;
    noMatchesHint: string;
    openTool: string;
    categories: Record<ToolCategory, { label: string; summary: string }>;
  };
  workspace: {
    localOnlyNotice: string;
    cleanDocumentNotice: string;
    testedLimitsLabel: string;
    dropTitle: string;
    dropHint: string;
    selectFile: string;
    selectFiles: string;
    pasteHint: string;
    replaceFile: string;
    clearWorkspace: string;
    resetSettings: string;
    undo: string;
    redo: string;
    process: string;
    processing: string;
    cancel: string;
    download: string;
    continueEditing: string;
    downloadZip: string;
    downloadSingle: string;
    previewTab: string;
    compareTab: string;
    zoom100: string;
    zoomFit: string;
    checkerboard: string;
    beforeLabel: string;
    afterLabel: string;
    inputStats: string;
    outputStats: string;
    dimensions: string;
    fileSize: string;
    detectedFormat: string;
    sizeChange: string;
    smaller: string;
    larger: string;
    unchanged: string;
    kbConvention: string;
    alreadyUnderTarget: string;
    targetNotMet: string;
    allowResizeForTarget: string;
    animatedWarningTitle: string;
    animatedWarningBody: string;
    continueStillExport: string;
    heicMultiFrameNotice: string;
    frameSelectLabel: string;
    transparentBackgroundNotice: string;
    backgroundColorLabel: string;
    transparentOption: string;
    outputFormatLabel: string;
    qualityLabel: string;
    qualityPresetLow: string;
    qualityPresetBalanced: string;
    qualityPresetHigh: string;
    pngColorsLabel: string;
    pngLossless: string;
    targetSizeLabel: string;
    resizeModeLabel: string;
    resizeModes: {
      exact: string;
      percentage: string;
      fit: string;
      fill: string;
      pad: string;
    };
    widthLabel: string;
    heightLabel: string;
    percentageLabel: string;
    lockAspect: string;
    allowUpscale: string;
    upscaleHint: string;
    cropAspectLabel: string;
    cropFree: string;
    cropX: string;
    cropY: string;
    cropWidth: string;
    cropHeight: string;
    rotateLeft: string;
    rotateRight: string;
    customAngle: string;
    edgeBehavior: string;
    edgeExpand: string;
    edgeCrop: string;
    flipHorizontal: string;
    flipVertical: string;
    padTop: string;
    padRight: string;
    padBottom: string;
    padLeft: string;
    brightness: string;
    contrast: string;
    saturation: string;
    grayscale: string;
    sepia: string;
    blur: string;
    sharpen: string;
    watermarkTextLabel: string;
    watermarkImageLabel: string;
    watermarkSelectLogo: string;
    watermarkPosition: string;
    watermarkOpacity: string;
    watermarkScale: string;
    watermarkMargin: string;
    watermarkColor: string;
    cornerRadiusLabel: string;
    colorPickerHint: string;
    copiedLabel: string;
    copyHex: string;
    copyRgb: string;
    paletteHeading: string;
    metadataFoundHeading: string;
    metadataNoneFound: string;
    metadataRemovedHeading: string;
    metadataUninspectedHeading: string;
    metadataStripButton: string;
    batchQueueTitle: string;
    batchAddMore: string;
    batchStart: string;
    batchCancelRemaining: string;
    batchRemove: string;
    batchStatusPending: string;
    batchStatusProcessing: string;
    batchStatusDone: string;
    batchStatusError: string;
    batchStatusCancelled: string;
    batchSummary: string;
    batchMultiFrameTitle: string;
    batchMultiFrameBody: string;
    batchMultiFrameContinue: string;
    batchMultiFrameSkip: string;
    batchMultiFrameRemove: string;
    instructionsHeading: string;
    exampleHeading: string;
    limitationsHeading: string;
    relatedToolsHeading: string;
    backToDirectory: string;
    errorZeroByte: string;
    errorCorrupt: string;
    errorUnsupported: string;
    errorPixelLimit: string;
    errorFileSizeLimit: string;
    errorSvgBlocked: string;
    errorEncoderUnavailable: string;
    errorCancelled: string;
    tryAnotherFile: string;
    editor: {
      tabCrop: string;
      tabRotate: string;
      tabResize: string;
      tabWatermark: string;
      tabExport: string;
      tabsLabel: string;
      sourceLabel: string;
      outputLabel: string;
      resetPhoto: string;
      backToTool: string;
      continuedFromNotice: string;
      cropAspectSquare: string;
      cropAspect43: string;
      cropAspect169: string;
      cropHint: string;
      applyCrop: string;
      resetCropSelection: string;
      appliedStepsLabel: string;
      rotateHint: string;
      currentDimensionsLabel: string;
      resizeHint: string;
      finalOutputDimensionsLabel: string;
      resetDimensions: string;
      watermarkHint: string;
      watermarkPlaceholder: string;
      watermarkSizeLabel: string;
      watermarkPlacementLabel: string;
      watermarkRemoveOverlay: string;
      anchorTopLeft: string;
      anchorTopRight: string;
      anchorBottomLeft: string;
      anchorBottomRight: string;
      anchorCenter: string;
      exportHint: string;
      exportFilenameLabel: string;
      exportReadyTitle: string;
      exportButton: string;
      exportingButton: string;
      downloadEdited: string;
      pngTransparencyPreserved: string;
      jpgTransparencyFillNotice: string;
      multiFrameWarningTitle: string;
      multiFrameWarningBody: string;
      multiFrameContinue: string;
      multiFrameReplace: string;
      projectTitleLabel: string;
      projectTitlePlaceholder: string;
      saveProject: string;
      savingProject: string;
      saveAsNewProject: string;
      savedStatus: string;
      unsavedChanges: string;
      uploadingAssets: string;
      loadingProject: string;
      reopenNotice: string;
      conflictTitle: string;
      conflictBody: string;
      conflictReloadLatest: string;
      conflictSaveAsNew: string;
      guestSaveTitle: string;
      guestSaveBody: string;
      cloudUnavailableInline: string;
    };
  };
  guides: {
    pageTitle: string;
    metaDescription: string;
    heading: string;
    subheading: string;
    readGuide: string;
    backToGuides: string;
    openMatchingTool: string;
    exampleHeading: string;
    keyTakeaways: string;
    readingTimeUnit: string;
  };
  consent: {
    bannerTitle: string;
    bannerBody: string;
    accept: string;
    decline: string;
    manage: string;
    currentStatusLabel: string;
    statusAccepted: string;
    statusDeclined: string;
    statusUnset: string;
    preferencesTitle: string;
    preferencesIntro: string;
    workspaceIsolationNote: string;
    withdrawReloadNote: string;
  };
  legal: {
    aboutTitle: string;
    contactTitle: string;
    privacyTitle: string;
    termsTitle: string;
    cookiesTitle: string;
    supportEmailLabel: string;
    mailtoCta: string;
    notFoundTitle: string;
    notFoundBody: string;
    notFoundBackHome: string;
    notFoundBrowseTools: string;
  };
  footer: {
    toolsHeading: string;
    guidesHeading: string;
    companyHeading: string;
    privacyNote: string;
  };
  account: {
    signInTitle: string;
    signInSubtitle: string;
    signUpTitle: string;
    signUpSubtitle: string;
    forgotTitle: string;
    forgotSubtitle: string;
    emailLabel: string;
    passwordLabel: string;
    nameLabel: string;
    newPasswordLabel: string;
    resetTokenLabel: string;
    signInButton: string;
    signingInButton: string;
    signUpButton: string;
    signingUpButton: string;
    sendResetButton: string;
    confirmResetButton: string;
    forgotPasswordLink: string;
    noAccountPrompt: string;
    haveAccountPrompt: string;
    backToSignIn: string;
    resetSentMessage: string;
    resetSuccessMessage: string;
    signedOutNotice: string;
    unavailableTitle: string;
    unavailableBody: string;
    unavailableGuestHint: string;
    missingEnvLabel: string;
    projectsTitle: string;
    projectsSubtitle: string;
    projectsEmptyTitle: string;
    projectsEmptyBody: string;
    newProjectCta: string;
    openInEditor: string;
    renameAction: string;
    saveRename: string;
    cancelAction: string;
    deleteAction: string;
    deleteProjectConfirmTitle: string;
    deleteProjectConfirmBody: string;
    deleteProjectConfirmButton: string;
    updatedLabel: string;
    revisionLabel: string;
    imagesTitle: string;
    imagesSubtitle: string;
    imagesUploadCta: string;
    imagesUploading: string;
    imagesSupportedHint: string;
    imagesEmptyTitle: string;
    imagesEmptyBody: string;
    usedByProjectsLabel: string;
    deleteImageConfirmTitle: string;
    deleteImageConfirmBody: string;
    deleteImageInUseTitle: string;
    deleteImageInUseBody: string;
    deleteImageAndProjectsButton: string;
    signInRequiredTitle: string;
    signInRequiredBody: string;
    retryButton: string;
    loadingLabel: string;
    modalSignInTab: string;
    modalSignUpTab: string;
    modalKeepEditsNote: string;
  };
}

export const dictionaries: Record<Locale, Dictionary> = {
  en: {
    localeName: 'English',
    otherLocaleName: 'Español',
    otherLocaleCode: 'es',
    nav: {
      tools: 'Tools',
      guides: 'Guides',
      about: 'About',
      contact: 'Contact',
      privacy: 'Privacy',
      terms: 'Terms',
      cookies: 'Cookie Preferences',
      skipToContent: 'Skip to main content',
      themeLight: 'Light',
      themeDark: 'Dark',
      switchTheme: 'Toggle color theme',
      switchLanguage: 'Switch language to Español',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      signIn: 'Sign in',
      createAccount: 'Create account',
      myProjects: 'My Projects',
      myImages: 'My Images',
      signOut: 'Sign out',
    },
    home: {
      title: 'ZunifyImage — All-in-One Image Tools (Local Editing & Optional Private Projects)',
      metaDescription:
        'Convert, compress, resize, crop, and edit JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP, and SVG images directly in your browser. Optional accounts let you save editable projects privately.',
      headline: 'Convert, compress, resize, and edit images locally—or save projects to your account',
      subheadline:
        'Guest editing runs 100% locally in your browser with zero uploads. Create a free account anytime to store original images privately and reopen editable Photo Editor projects later.',
      privacySummary:
        'Guest tools never upload your photos. Files are stored in private cloud storage only when you sign in and click Upload or Save Project.',
      acceptedFormatsLabel: 'Accepted formats',
      acceptedFormatsValue: 'JPEG, PNG, WebP, AVIF, HEIC/HEIF, GIF, BMP, and sanitized SVG',
      primaryCta: 'Convert an Image',
      entryPointsHeading: 'Start with a common task',
      entryConvert: {
        title: 'Convert',
        desc: 'Switch between JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP, and SVG with format validation.',
        cta: 'Open Converter',
      },
      entryCompress: {
        title: 'Compress',
        desc: 'Reduce image file size with quality controls, PNG palette quantization, or a KB target.',
        cta: 'Open Compressor',
      },
      entryResize: {
        title: 'Resize',
        desc: 'Change pixel dimensions, scale by percentage, fit a box, or match social presets.',
        cta: 'Open Resizer',
      },
      entryCrop: {
        title: 'Crop',
        desc: 'Trim freeform or lock to 1:1, 4:3, 3:2, 16:9, and 9:16 mapped to source pixels.',
        cta: 'Open Cropper',
      },
      entryEditor: {
        title: 'Photo Editor',
        desc: 'Crop, rotate, resize, add a watermark, and export JPG, PNG, or WebP in one continuous session.',
        cta: 'Open Photo Editor',
      },
      howItWorksHeading: 'How local processing works',
      howItWorksSteps: [
        {
          step: '01',
          title: 'Open a clean workspace',
          desc: 'Every tool opens in a dedicated document with no ad or tracking scripts loaded.',
        },
        {
          step: '02',
          title: 'Decode and edit on-device',
          desc: 'Files are inspected by binary signature and transformed locally via Canvas and self-hosted WebAssembly.',
        },
        {
          step: '03',
          title: 'Verify and download',
          desc: 'Outputs are checked for valid format headers and dimensions before download is enabled.',
        },
      ],
      directoryHeading: 'All image tools',
      directorySubheading:
        'Search by format, goal, or common task such as "jpg", "make image smaller", or "change dimensions".',
      guidesHeading: 'Practical image guides',
      guidesSubheading:
        'Clear walkthroughs with concrete examples and direct links to configured tools.',
      viewAllGuides: 'Browse all guides',
      viewAllTools: 'Open full tools directory',
      privacyGuaranteeTitle: 'Local by default, private when saved',
      privacyGuaranteePoints: [
        'Guest tools and local exports never upload your files or require an account.',
        'When you sign in and click Upload or Save Project, your original images and edits stay in private account storage.',
        'Dedicated tool, editor, project, and account documents block third-party ad scripts and trackers.',
      ],
    },
    directory: {
      pageTitle: 'Image Tools Directory — ZunifyImage',
      metaDescription:
        'Browse 58 local browser image tools across format conversion, compression, resizing, cropping, editing, metadata removal, and batch processing.',
      heading: 'Image Tools Directory',
      subheading:
        'Choose a tool below. Every link opens a clean, ad-free local workspace for your images.',
      searchPlaceholder: 'Search tools (e.g. jpg, make image smaller, reduce file size, heic)...',
      searchLabel: 'Search image tools',
      clearSearch: 'Clear search',
      allCategories: 'All tools',
      showingCount: 'Showing {count} tools',
      noMatchesTitle: 'No matching tools found',
      noMatchesHint: 'Try searching by format (PNG, WebP, HEIC) or goal (compress, resize, crop, watermark).',
      openTool: 'Open tool',
      categories: {
        convert: {
          label: 'Format Conversion',
          summary: 'Convert between JPEG, PNG, WebP, AVIF, HEIC, BMP, GIF stills, and sanitized SVG.',
        },
        compress: {
          label: 'Compression & File Size',
          summary: 'Optimize quality, quantize PNG palettes, or aim for 100 KB, 200 KB, 500 KB, or a custom KB limit.',
        },
        dimensions: {
          label: 'Dimensions & Composition',
          summary: 'Resize, crop aspect ratios, rotate, flip, pad canvases, and match standard publishing dimensions.',
        },
        edit: {
          label: 'Editing & Privacy Utilities',
          summary: 'Adjust tone, sharpen, watermark, round corners, pick colors, extract palettes, and remove EXIF/GPS.',
        },
        batch: {
          label: 'Batch Workflows',
          summary: 'Convert, compress, or resize multiple images locally with per-file progress and ZIP export.',
        },
      },
    },
    workspace: {
      localOnlyNotice: 'Guest editing runs locally on your device. Nothing uploads unless you choose Save Project.',
      cleanDocumentNotice: 'Isolated workspace document · No ad or tracking scripts',
      testedLimitsLabel: 'Tested local limits: up to 50 MB per file · up to 48 megapixels (8000 × 6000 px)',
      dropTitle: 'Select or drop an image',
      dropHint: 'Or paste an image from your clipboard (Ctrl+V / Cmd+V)',
      selectFile: 'Choose image file',
      selectFiles: 'Choose image files',
      pasteHint: 'Clipboard image paste supported',
      replaceFile: 'Replace file',
      clearWorkspace: 'Clear workspace',
      resetSettings: 'Reset settings',
      undo: 'Undo',
      redo: 'Redo',
      process: 'Apply & prepare download',
      processing: 'Processing locally...',
      cancel: 'Cancel',
      download: 'Download result',
      continueEditing: 'Continue editing',
      downloadZip: 'Download ZIP ({count} files)',
      downloadSingle: 'Download',
      previewTab: 'Preview',
      compareTab: 'Before / After',
      zoom100: '100% zoom',
      zoomFit: 'Fit preview',
      checkerboard: 'Transparency grid',
      beforeLabel: 'Original',
      afterLabel: 'Output',
      inputStats: 'Input',
      outputStats: 'Output',
      dimensions: 'Dimensions',
      fileSize: 'Size',
      detectedFormat: 'Detected format',
      sizeChange: 'Change',
      smaller: 'smaller',
      larger: 'larger',
      unchanged: 'same size',
      kbConvention: 'File sizes use decimal KB (1 KB = 1,000 bytes).',
      alreadyUnderTarget:
        'This file is already {current} ({target} target). No extra lossy re-compression is needed unless you choose to force re-encoding.',
      targetNotMet:
        'Target of {target} could not be reached with current settings. Best achieved size: {achieved}. Enable dimension scaling below if you want to reduce resolution.',
      allowResizeForTarget: 'Allow reducing dimensions if quality alone cannot reach target',
      animatedWarningTitle: 'Animated image detected ({frames} frames)',
      animatedWarningBody:
        'Exporting to a still format keeps only the first frame and discards animation. Review this before exporting or cancel to keep your file untouched.',
      continueStillExport: 'Continue as still image',
      heicMultiFrameNotice: 'Multi-image HEIC container detected ({frames} images).',
      frameSelectLabel: 'Select image frame',
      transparentBackgroundNotice:
        'Transparent pixels detected. JPEG does not support transparency, so choose a matte background color below.',
      backgroundColorLabel: 'Background fill color',
      transparentOption: 'Transparent',
      outputFormatLabel: 'Output format',
      qualityLabel: 'Quality',
      qualityPresetLow: 'Smaller file (60%)',
      qualityPresetBalanced: 'Balanced (80%)',
      qualityPresetHigh: 'High detail (92%)',
      pngColorsLabel: 'PNG color palette',
      pngLossless: 'Lossless (full 32-bit color)',
      targetSizeLabel: 'Target size (decimal KB)',
      resizeModeLabel: 'Resize mode',
      resizeModes: {
        exact: 'Exact pixels',
        percentage: 'Percentage scale',
        fit: 'Fit inside box',
        fill: 'Fill and crop',
        pad: 'Pad to exact size',
      },
      widthLabel: 'Width (px)',
      heightLabel: 'Height (px)',
      percentageLabel: 'Scale (%)',
      lockAspect: 'Lock aspect ratio',
      allowUpscale: 'Allow upscaling smaller images',
      upscaleHint: 'When off, images smaller than the requested box stay at their original dimensions.',
      cropAspectLabel: 'Aspect ratio',
      cropFree: 'Custom / Freeform',
      cropX: 'Left (X px)',
      cropY: 'Top (Y px)',
      cropWidth: 'Crop width (px)',
      cropHeight: 'Crop height (px)',
      rotateLeft: 'Rotate left 90°',
      rotateRight: 'Rotate right 90°',
      customAngle: 'Custom angle (°)',
      edgeBehavior: 'Rotated canvas edge',
      edgeExpand: 'Expand canvas (keep whole image)',
      edgeCrop: 'Crop inside original frame',
      flipHorizontal: 'Flip horizontal',
      flipVertical: 'Flip vertical',
      padTop: 'Top (px)',
      padRight: 'Right (px)',
      padBottom: 'Bottom (px)',
      padLeft: 'Left (px)',
      brightness: 'Brightness',
      contrast: 'Contrast',
      saturation: 'Saturation',
      grayscale: 'Grayscale',
      sepia: 'Sepia',
      blur: 'Blur (px)',
      sharpen: 'Sharpen strength',
      watermarkTextLabel: 'Watermark text',
      watermarkImageLabel: 'Overlay image (PNG / WebP / SVG)',
      watermarkSelectLogo: 'Select overlay image',
      watermarkPosition: 'Placement',
      watermarkOpacity: 'Opacity (%)',
      watermarkScale: 'Scale (%)',
      watermarkMargin: 'Edge margin (px)',
      watermarkColor: 'Text color',
      cornerRadiusLabel: 'Corner radius (px)',
      colorPickerHint: 'Click anywhere on the image to sample a color.',
      copiedLabel: 'Copied',
      copyHex: 'Copy HEX',
      copyRgb: 'Copy RGB',
      paletteHeading: 'Extracted dominant colors',
      metadataFoundHeading: 'Detected metadata fields',
      metadataNoneFound: 'No EXIF, GPS, IPTC, or XMP metadata blocks were detected in this file.',
      metadataRemovedHeading: 'Verified removed in exported file',
      metadataUninspectedHeading: 'Notes / uninspected segments',
      metadataStripButton: 'Remove metadata & verify output',
      batchQueueTitle: 'Batch queue',
      batchAddMore: 'Add more images',
      batchStart: 'Process batch',
      batchCancelRemaining: 'Cancel remaining',
      batchRemove: 'Remove',
      batchStatusPending: 'Queued',
      batchStatusProcessing: 'Processing',
      batchStatusDone: 'Ready',
      batchStatusError: 'Failed',
      batchStatusCancelled: 'Cancelled',
      batchSummary: '{done} succeeded · {failed} failed · {pending} remaining',
      batchMultiFrameTitle: 'Multi-frame or animated files detected ({count})',
      batchMultiFrameBody:
        'Batch export converts each file to a single still image (frame 1). Animated GIF motion or extra HEIC frames will be flattened if you continue.',
      batchMultiFrameContinue: 'Continue (flatten frame 1)',
      batchMultiFrameSkip: 'Skip multi-frame files & process rest',
      batchMultiFrameRemove: 'Remove multi-frame files',
      instructionsHeading: 'How to use this tool',
      exampleHeading: 'Practical example',
      limitationsHeading: 'Format behavior & limitations',
      relatedToolsHeading: 'Related tools',
      backToDirectory: 'All tools',
      errorZeroByte: 'This file is empty (0 bytes). Select a valid image file.',
      errorCorrupt: 'This file appears corrupted or truncated and could not be decoded.',
      errorUnsupported: 'Unsupported or mismatched file format. Detected signature: {sig}.',
      errorPixelLimit:
        'Image dimensions ({w} × {h}) exceed the tested local browser limit of 48 megapixels.',
      errorFileSizeLimit: 'File exceeds the tested local limit of 50 MB.',
      errorSvgBlocked:
        'Unsafe SVG content was blocked ({reason}). External URLs, scripts, event handlers, and foreignObject elements are not allowed.',
      errorEncoderUnavailable:
        'This browser cannot encode {format} and the local codec could not initialize.',
      errorCancelled: 'Processing was cancelled.',
      tryAnotherFile: 'Choose another file',
      editor: {
        tabCrop: 'Crop',
        tabRotate: 'Rotate',
        tabResize: 'Resize',
        tabWatermark: 'Watermark',
        tabExport: 'Export',
        tabsLabel: 'Photo editor controls',
        sourceLabel: 'Source',
        outputLabel: 'Output',
        resetPhoto: 'Reset photo',
        backToTool: 'Back to {tool}',
        continuedFromNotice: 'Continuing locally with your processed image from {tool}.',
        cropAspectSquare: 'Square (1:1)',
        cropAspect43: '4:3',
        cropAspect169: '16:9',
        cropHint: 'Choose an aspect ratio or drag the box on the preview, then apply the crop.',
        applyCrop: 'Apply crop',
        resetCropSelection: 'Full frame',
        appliedStepsLabel: 'Applied edits',
        rotateHint: 'Rotate 90° left or right. Displayed width and height update immediately.',
        currentDimensionsLabel: 'Current dimensions',
        resizeHint: 'Set final pixel dimensions based on your cropped and rotated photo.',
        finalOutputDimensionsLabel: 'Final output dimensions',
        resetDimensions: 'Match current size',
        watermarkHint: 'Add text or a logo overlay. Size and margins scale identically on export.',
        watermarkPlaceholder: 'Type watermark text (e.g. ZunifyImage)',
        watermarkSizeLabel: 'Size (%)',
        watermarkPlacementLabel: 'Corner placement',
        watermarkRemoveOverlay: 'Remove overlay',
        anchorTopLeft: 'Top left',
        anchorTopRight: 'Top right',
        anchorBottomLeft: 'Bottom left',
        anchorBottomRight: 'Bottom right',
        anchorCenter: 'Center',
        exportHint: 'Renders from the original-resolution source in the exact order shown in preview.',
        exportFilenameLabel: 'Download filename',
        exportReadyTitle: 'Ready to download',
        exportButton: 'Export edited photo',
        exportingButton: 'Exporting locally...',
        downloadEdited: 'Download',
        pngTransparencyPreserved: 'PNG export preserves original transparency.',
        jpgTransparencyFillNotice:
          'Transparency detected. JPG does not support transparency, so choose a background color below.',
        multiFrameWarningTitle: 'Multi-frame image detected ({frames} frames)',
        multiFrameWarningBody:
          'This file contains multiple frames. Editing and exporting creates a single still image and discards animation or extra frames. Choose a frame below or replace the file.',
        multiFrameContinue: 'Continue with frame #{frame}',
        multiFrameReplace: 'Cancel / choose another file',
        projectTitleLabel: 'Project title',
        projectTitlePlaceholder: 'Untitled project',
        saveProject: 'Save Project',
        savingProject: 'Saving...',
        saveAsNewProject: 'Save as new',
        savedStatus: 'Saved (rev {rev})',
        unsavedChanges: 'Unsaved changes',
        uploadingAssets: 'Uploading original image privately...',
        loadingProject: 'Loading saved project...',
        reopenNotice: 'Editing saved project · Changes stay local until you click Save Project.',
        conflictTitle: 'Newer version saved in another tab',
        conflictBody:
          'This project was updated elsewhere while you were editing. Reload the latest saved version or save your current edits as a new project.',
        conflictReloadLatest: 'Reload latest version',
        conflictSaveAsNew: 'Save my edits as new project',
        guestSaveTitle: 'Sign in to save this project',
        guestSaveBody:
          'Your current photo and edits stay right here in memory while you sign in or create an account.',
        cloudUnavailableInline:
          'Cloud project saving is unavailable until Neon and Uploadthing credentials are configured. Local editing and downloading still work normally.',
      },
    },
    guides: {
      pageTitle: 'Image Guides & Walkthroughs — ZunifyImage',
      metaDescription:
        'Practical guides on choosing JPEG/PNG/WebP/AVIF, compressing under KB limits, resizing without stretching, transparency, HEIC conversion, and removing GPS metadata.',
      heading: 'Practical Image Guides',
      subheading:
        'Clear, tested references for everyday image tasks—each linked directly to the matching local tool.',
      readGuide: 'Read guide',
      backToGuides: 'All guides',
      openMatchingTool: 'Open matching tool',
      exampleHeading: 'Worked example',
      keyTakeaways: 'Key rules',
      readingTimeUnit: 'min read',
    },
    consent: {
      bannerTitle: 'Cookie & ad preferences',
      bannerBody:
        'Image processing runs locally in your browser with zero file uploads. Optional Onclicka ads only load if you accept, and private workspaces stay strictly isolated from ad scripts.',
      accept: 'Accept',
      decline: 'Decline',
      manage: 'Preferences',
      currentStatusLabel: 'Current preference',
      statusAccepted: 'Accepted (optional Onclicka ads permitted)',
      statusDeclined: 'Declined (zero ad or analytics requests)',
      statusUnset: 'Not chosen yet (zero ad or analytics requests)',
      preferencesTitle: 'Cookie & Advertising Preferences',
      preferencesIntro:
        'Control whether optional Onclicka display and slider ads may load. Your local image processing stays private in your browser, and sensitive account, sign-in, and editor documents keep publisher scripts strictly isolated.',
      workspaceIsolationNote:
        'All guest image processing runs locally inside your browser; on tools, the Photo Editor, sign-in, and account pages, display slots load exclusively inside isolated frames with zero access to passwords, cookies, image bytes, or editor state.',
      withdrawReloadNote:
        'Declining or withdrawing consent reloads the current page so previously loaded public scripts cannot remain active.',
    },
    legal: {
      aboutTitle: 'About ZunifyImage',
      contactTitle: 'Contact ZunifyImage',
      privacyTitle: 'Privacy Policy',
      termsTitle: 'Terms of Use',
      cookiesTitle: 'Cookie Preferences',
      supportEmailLabel: 'Support email',
      mailtoCta: 'Email zunifytechllc@gmail.com',
      notFoundTitle: 'Page or tool not found',
      notFoundBody:
        'The page or image tool you requested does not exist on ZunifyImage. Browse the tools directory or return to the homepage.',
      notFoundBackHome: 'Go to homepage',
      notFoundBrowseTools: 'Browse all tools',
    },
    footer: {
      toolsHeading: 'Popular tools',
      guidesHeading: 'Guides',
      companyHeading: 'ZunifyImage',
      privacyNote:
        'Guest image tools run locally in your browser. Files are only stored privately when you sign in and click Upload or Save Project.',
    },
    account: {
      signInTitle: 'Sign in to ZunifyImage',
      signInSubtitle: 'Access your private image library and reopen editable Photo Editor projects.',
      signUpTitle: 'Create a ZunifyImage account',
      signUpSubtitle: 'Store original images privately and pick up Photo Editor projects anytime.',
      forgotTitle: 'Reset your password',
      forgotSubtitle: 'Request a password reset email or apply a reset token below.',
      emailLabel: 'Email address',
      passwordLabel: 'Password',
      nameLabel: 'Display name (optional)',
      newPasswordLabel: 'New password (min 8 characters)',
      resetTokenLabel: 'Reset token',
      signInButton: 'Sign in',
      signingInButton: 'Signing in...',
      signUpButton: 'Create account',
      signingUpButton: 'Creating account...',
      sendResetButton: 'Send reset email',
      confirmResetButton: 'Update password',
      forgotPasswordLink: 'Forgot password?',
      noAccountPrompt: 'Need an account?',
      haveAccountPrompt: 'Already have an account?',
      backToSignIn: 'Back to sign in',
      resetSentMessage: 'If an account matches that email, a password reset link has been sent.',
      resetSuccessMessage: 'Password updated. You can now sign in with your new password.',
      signedOutNotice: 'You have been signed out.',
      unavailableTitle: 'Cloud accounts & storage are not configured yet',
      unavailableBody:
        'This deployment does not have Neon PostgreSQL, Neon Auth, or Uploadthing credentials configured yet. No account or cloud data can be saved until the site owner adds the required environment variables.',
      unavailableGuestHint:
        'All 58 local browser tools and the Photo Editor continue working offline on your device right now.',
      missingEnvLabel: 'Missing server variables',
      projectsTitle: 'My Projects',
      projectsSubtitle: 'Reopen editable Photo Editor projects with their original image and cumulative edit steps.',
      projectsEmptyTitle: 'No saved projects yet',
      projectsEmptyBody: 'Open a photo in the Photo Editor, make edits, and click Save Project to store it here.',
      newProjectCta: 'Open Photo Editor',
      openInEditor: 'Open in editor',
      renameAction: 'Rename',
      saveRename: 'Save title',
      cancelAction: 'Cancel',
      deleteAction: 'Delete',
      deleteProjectConfirmTitle: 'Delete saved project?',
      deleteProjectConfirmBody:
        'This removes the saved project and its edit steps. Your original image remains safely in My Images unless you delete it there.',
      deleteProjectConfirmButton: 'Delete project',
      updatedLabel: 'Updated',
      revisionLabel: 'Rev',
      imagesTitle: 'My Images',
      imagesSubtitle: 'Private original images and watermark logos stored in your account.',
      imagesUploadCta: 'Upload image',
      imagesUploading: 'Uploading privately...',
      imagesSupportedHint: 'Supported private cloud formats: JPEG, PNG, WebP, GIF, BMP, AVIF, HEIC (up to 25 MB, 48 MP).',
      imagesEmptyTitle: 'No uploaded images yet',
      imagesEmptyBody: 'Upload an original photo here or click Save Project inside the Photo Editor.',
      usedByProjectsLabel: 'Used in {count} project(s)',
      deleteImageConfirmTitle: 'Delete image permanently?',
      deleteImageConfirmBody: 'This permanently deletes the image from your private cloud storage.',
      deleteImageInUseTitle: 'Image is used by saved projects',
      deleteImageInUseBody:
        'Deleting this image requires also deleting the saved project(s) listed below so no project is left broken.',
      deleteImageAndProjectsButton: 'Delete referencing project(s) & image',
      signInRequiredTitle: 'Sign in to view your private library',
      signInRequiredBody: 'Sign in or create an account to access saved projects and uploaded images.',
      retryButton: 'Try again',
      loadingLabel: 'Loading...',
      modalSignInTab: 'Sign in',
      modalSignUpTab: 'Create account',
      modalKeepEditsNote: 'Your current photo and edits stay in memory and will save immediately after sign-in.',
    },
  },
  es: {
    localeName: 'Español',
    otherLocaleName: 'English',
    otherLocaleCode: 'en',
    nav: {
      tools: 'Herramientas',
      guides: 'Guías',
      about: 'Acerca de',
      contact: 'Contacto',
      privacy: 'Privacidad',
      terms: 'Términos',
      cookies: 'Preferencias de cookies',
      skipToContent: 'Ir al contenido principal',
      themeLight: 'Claro',
      themeDark: 'Oscuro',
      switchTheme: 'Cambiar tema de color',
      switchLanguage: 'Cambiar idioma a English',
      openMenu: 'Abrir menú de navegación',
      closeMenu: 'Cerrar menú de navegación',
      signIn: 'Iniciar sesión',
      createAccount: 'Crear cuenta',
      myProjects: 'Mis proyectos',
      myImages: 'Mis imágenes',
      signOut: 'Cerrar sesión',
    },
    home: {
      title: 'ZunifyImage — Herramientas de Imagen Todo en Uno (Edición Local y Proyectos Privados)',
      metaDescription:
        'Convierte, comprime, redimensiona, recorta y edita imágenes JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP y SVG directamente en tu navegador. Con cuenta opcional puedes guardar proyectos editables en privado.',
      headline: 'Convierte, comprime, redimensiona y edita imágenes en local o guarda proyectos en tu cuenta',
      subheadline:
        'El modo invitado funciona 100 % en tu navegador sin subir archivos. Crea una cuenta gratuita cuando quieras para guardar imágenes privadas y reabrir proyectos editables.',
      privacySummary:
        'Las herramientas en modo invitado nunca suben tus fotos. Solo se almacenan en privado cuando inicias sesión y pulsas Subir o Guardar proyecto.',
      acceptedFormatsLabel: 'Formatos aceptados',
      acceptedFormatsValue: 'JPEG, PNG, WebP, AVIF, HEIC/HEIF, GIF, BMP y SVG saneado',
      primaryCta: 'Convertir una imagen',
      entryPointsHeading: 'Empieza con una tarea habitual',
      entryConvert: {
        title: 'Convertir',
        desc: 'Cambia entre JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP y SVG con validación real de formato.',
        cta: 'Abrir conversor',
      },
      entryCompress: {
        title: 'Comprimir',
        desc: 'Reduce el peso del archivo con ajustes de calidad, paleta PNG o un límite exacto en KB.',
        cta: 'Abrir compresor',
      },
      entryResize: {
        title: 'Redimensionar',
        desc: 'Cambia dimensiones en píxeles, escala por porcentaje, ajusta a una caja o usa preajustes.',
        cta: 'Abrir redimensionador',
      },
      entryCrop: {
        title: 'Recortar',
        desc: 'Recorta libremente o con proporciones 1:1, 4:3, 3:2, 16:9 y 9:16 sobre píxeles originales.',
        cta: 'Abrir recortador',
      },
      entryEditor: {
        title: 'Editor de fotos',
        desc: 'Recorta, rota, redimensiona, añade marca de agua y exporta JPG, PNG o WebP en una sola sesión.',
        cta: 'Abrir editor de fotos',
      },
      howItWorksHeading: 'Cómo funciona el procesamiento local',
      howItWorksSteps: [
        {
          step: '01',
          title: 'Abre un espacio limpio',
          desc: 'Cada herramienta se abre en un documento independiente sin anuncios ni rastreadores.',
        },
        {
          step: '02',
          title: 'Decodifica y edita en tu dispositivo',
          desc: 'Los archivos se validan por firma binaria y se procesan localmente con Canvas y WebAssembly propio.',
        },
        {
          step: '03',
          title: 'Verifica y descarga',
          desc: 'El resultado se comprueba en formato y dimensiones antes de habilitar la descarga.',
        },
      ],
      directoryHeading: 'Todas las herramientas de imagen',
      directorySubheading:
        'Busca por formato, objetivo o frases habituales como "jpg", "reducir peso", "hacer imagen más pequeña" o "cambiar dimensiones".',
      guidesHeading: 'Guías prácticas de imagen',
      guidesSubheading:
        'Explicaciones claras con ejemplos concretos y enlaces directos a la herramienta configurada.',
      viewAllGuides: 'Ver todas las guías',
      viewAllTools: 'Abrir directorio completo',
      privacyGuaranteeTitle: 'Local por defecto, privado al guardar',
      privacyGuaranteePoints: [
        'Las herramientas en modo invitado y las descargas locales nunca suben tus archivos ni piden cuenta.',
        'Al iniciar sesión y elegir Subir o Guardar proyecto, tus imágenes y ediciones quedan en almacenamiento privado.',
        'Los documentos de herramientas, editor, proyectos y cuenta bloquean anuncios y rastreadores de terceros.',
      ],
    },
    directory: {
      pageTitle: 'Directorio de Herramientas de Imagen — ZunifyImage',
      metaDescription:
        'Explora 58 herramientas locales de imagen en el navegador para convertir, comprimir, redimensionar, recortar, editar, eliminar metadatos y procesar por lotes.',
      heading: 'Directorio de herramientas de imagen',
      subheading:
        'Elige una herramienta. Cada enlace abre un espacio de trabajo local limpio y sin anuncios.',
      searchPlaceholder: 'Buscar herramientas (ej. jpg, reducir peso, cambiar dimensiones, heic)...',
      searchLabel: 'Buscar herramientas de imagen',
      clearSearch: 'Limpiar búsqueda',
      allCategories: 'Todas',
      showingCount: 'Mostrando {count} herramientas',
      noMatchesTitle: 'No se encontraron herramientas',
      noMatchesHint: 'Prueba buscando por formato (PNG, WebP, HEIC) o acción (comprimir, redimensionar, recortar).',
      openTool: 'Abrir herramienta',
      categories: {
        convert: {
          label: 'Conversión de formatos',
          summary: 'Convierte entre JPEG, PNG, WebP, AVIF, HEIC, BMP, fotogramas GIF y SVG saneado.',
        },
        compress: {
          label: 'Compresión y tamaño',
          summary: 'Optimiza calidad, reduce paleta PNG o alcanza objetivos de 100 KB, 200 KB, 500 KB o personalizado.',
        },
        dimensions: {
          label: 'Dimensiones y composición',
          summary: 'Redimensiona, recorta proporciones, rota, voltea, amplía lienzo y aplica formatos estándar.',
        },
        edit: {
          label: 'Edición y privacidad',
          summary: 'Ajusta luz y color, enfoca, añade marcas de agua, redondea esquinas, extrae colores y borra EXIF/GPS.',
        },
        batch: {
          label: 'Flujos por lotes',
          summary: 'Convierte, comprime o redimensiona varias imágenes en local con progreso por archivo y descarga ZIP.',
        },
      },
    },
    workspace: {
      localOnlyNotice: 'La edición como invitado ocurre localmente en tu dispositivo. Nada se sube salvo que elijas Guardar proyecto.',
      cleanDocumentNotice: 'Documento de trabajo aislado · Sin anuncios ni rastreadores',
      testedLimitsLabel: 'Límites locales probados: hasta 50 MB por archivo · hasta 48 megapíxeles (8000 × 6000 px)',
      dropTitle: 'Selecciona o arrastra una imagen',
      dropHint: 'O pega una imagen desde el portapapeles (Ctrl+V / Cmd+V)',
      selectFile: 'Elegir imagen',
      selectFiles: 'Elegir imágenes',
      pasteHint: 'Compatible con pegar desde portapapeles',
      replaceFile: 'Reemplazar archivo',
      clearWorkspace: 'Limpiar espacio',
      resetSettings: 'Restablecer ajustes',
      undo: 'Deshacer',
      redo: 'Rehacer',
      process: 'Aplicar y preparar descarga',
      processing: 'Procesando en local...',
      cancel: 'Cancelar',
      download: 'Descargar resultado',
      continueEditing: 'Seguir editando',
      downloadZip: 'Descargar ZIP ({count} archivos)',
      downloadSingle: 'Descargar',
      previewTab: 'Vista previa',
      compareTab: 'Antes / Después',
      zoom100: 'Zoom 100%',
      zoomFit: 'Ajustar vista',
      checkerboard: 'Cuadrícula transparente',
      beforeLabel: 'Original',
      afterLabel: 'Resultado',
      inputStats: 'Entrada',
      outputStats: 'Salida',
      dimensions: 'Dimensiones',
      fileSize: 'Tamaño',
      detectedFormat: 'Formato detectado',
      sizeChange: 'Cambio',
      smaller: 'menos',
      larger: 'más',
      unchanged: 'igual',
      kbConvention: 'Los tamaños usan KB decimales (1 KB = 1.000 bytes).',
      alreadyUnderTarget:
        'Este archivo ya pesa {current} (objetivo {target}). No hace falta comprimirlo de nuevo salvo que quieras forzar la recodificación.',
      targetNotMet:
        'No se pudo alcanzar el objetivo de {target} con los ajustes actuales. Mejor tamaño logrado: {achieved}. Activa el ajuste de dimensiones abajo si deseas reducir resolución.',
      allowResizeForTarget: 'Permitir reducir dimensiones si la calidad sola no alcanza el objetivo',
      animatedWarningTitle: 'Imagen animada detectada ({frames} fotogramas)',
      animatedWarningBody:
        'Exportar a un formato fijo conserva solo el primer fotograma y descarta la animación. Confirma antes de exportar o cancela.',
      continueStillExport: 'Continuar como imagen fija',
      heicMultiFrameNotice: 'Contenedor HEIC con varias imágenes detectado ({frames} imágenes).',
      frameSelectLabel: 'Seleccionar fotograma',
      transparentBackgroundNotice:
        'Se detectaron píxeles transparentes. JPEG no admite transparencia; elige un color de fondo abajo.',
      backgroundColorLabel: 'Color de fondo',
      transparentOption: 'Transparente',
      outputFormatLabel: 'Formato de salida',
      qualityLabel: 'Calidad',
      qualityPresetLow: 'Archivo más ligero (60%)',
      qualityPresetBalanced: 'Equilibrado (80%)',
      qualityPresetHigh: 'Alto detalle (92%)',
      pngColorsLabel: 'Paleta de colores PNG',
      pngLossless: 'Sin pérdida (color completo de 32 bits)',
      targetSizeLabel: 'Tamaño objetivo (KB decimales)',
      resizeModeLabel: 'Modo de redimensionado',
      resizeModes: {
        exact: 'Píxeles exactos',
        percentage: 'Escala porcentual',
        fit: 'Encajar dentro de caja',
        fill: 'Rellenar y recortar',
        pad: 'Rellenar lienzo exacto',
      },
      widthLabel: 'Ancho (px)',
      heightLabel: 'Alto (px)',
      percentageLabel: 'Escala (%)',
      lockAspect: 'Bloquear proporción',
      allowUpscale: 'Permitir ampliar imágenes más pequeñas',
      upscaleHint: 'Si está desactivado, las imágenes menores que la caja conservan sus dimensiones originales.',
      cropAspectLabel: 'Relación de aspecto',
      cropFree: 'Personalizado / Libre',
      cropX: 'Izquierda (X px)',
      cropY: 'Arriba (Y px)',
      cropWidth: 'Ancho de recorte (px)',
      cropHeight: 'Alto de recorte (px)',
      rotateLeft: 'Rotar 90° izq.',
      rotateRight: 'Rotar 90° der.',
      customAngle: 'Ángulo personalizado (°)',
      edgeBehavior: 'Borde del lienzo rotado',
      edgeExpand: 'Ampliar lienzo (conservar imagen completa)',
      edgeCrop: 'Recortar dentro del marco original',
      flipHorizontal: 'Voltear horizontal',
      flipVertical: 'Voltear vertical',
      padTop: 'Arriba (px)',
      padRight: 'Derecha (px)',
      padBottom: 'Abajo (px)',
      padLeft: 'Izquierda (px)',
      brightness: 'Brillo',
      contrast: 'Contraste',
      saturation: 'Saturación',
      grayscale: 'Escala de grises',
      sepia: 'Sepia',
      blur: 'Desenfoque (px)',
      sharpen: 'Nitidez',
      watermarkTextLabel: 'Texto de marca de agua',
      watermarkImageLabel: 'Imagen superpuesta (PNG / WebP / SVG)',
      watermarkSelectLogo: 'Seleccionar imagen superpuesta',
      watermarkPosition: 'Posición',
      watermarkOpacity: 'Opacidad (%)',
      watermarkScale: 'Escala (%)',
      watermarkMargin: 'Margen del borde (px)',
      watermarkColor: 'Color del texto',
      cornerRadiusLabel: 'Radio de esquina (px)',
      colorPickerHint: 'Haz clic en cualquier punto de la imagen para tomar el color.',
      copiedLabel: 'Copiado',
      copyHex: 'Copiar HEX',
      copyRgb: 'Copiar RGB',
      paletteHeading: 'Colores dominantes extraídos',
      metadataFoundHeading: 'Metadatos detectados',
      metadataNoneFound: 'No se detectaron bloques EXIF, GPS, IPTC ni XMP en este archivo.',
      metadataRemovedHeading: 'Eliminación verificada en el archivo exportado',
      metadataUninspectedHeading: 'Notas / segmentos no inspeccionables',
      metadataStripButton: 'Eliminar metadatos y verificar salida',
      batchQueueTitle: 'Cola por lotes',
      batchAddMore: 'Añadir más imágenes',
      batchStart: 'Procesar lote',
      batchCancelRemaining: 'Cancelar pendientes',
      batchRemove: 'Quitar',
      batchStatusPending: 'En cola',
      batchStatusProcessing: 'Procesando',
      batchStatusDone: 'Listo',
      batchStatusError: 'Error',
      batchStatusCancelled: 'Cancelado',
      batchSummary: '{done} completados · {failed} con error · {pending} pendientes',
      batchMultiFrameTitle: 'Se detectaron archivos animados o multifotograma ({count})',
      batchMultiFrameBody:
        'El procesamiento por lotes exporta una sola imagen fija (fotograma 1). Si continúas, se descartará la animación GIF o los fotogramas adicionales HEIC.',
      batchMultiFrameContinue: 'Continuar (conservar fotograma 1)',
      batchMultiFrameSkip: 'Omitir archivos multifotograma y procesar el resto',
      batchMultiFrameRemove: 'Quitar archivos multifotograma',
      instructionsHeading: 'Cómo usar esta herramienta',
      exampleHeading: 'Ejemplo práctico',
      limitationsHeading: 'Comportamiento del formato y limitaciones',
      relatedToolsHeading: 'Herramientas relacionadas',
      backToDirectory: 'Todas las herramientas',
      errorZeroByte: 'Este archivo está vacío (0 bytes). Selecciona una imagen válida.',
      errorCorrupt: 'Este archivo parece dañado o incompleto y no se pudo decodificar.',
      errorUnsupported: 'Formato no admitido o no coincide con la extensión. Firma detectada: {sig}.',
      errorPixelLimit:
        'Las dimensiones ({w} × {h}) superan el límite local probado de 48 megapíxeles.',
      errorFileSizeLimit: 'El archivo supera el límite local probado de 50 MB.',
      errorSvgBlocked:
        'Se bloqueó contenido SVG inseguro ({reason}). No se permiten URLs externas, scripts, manejadores de eventos ni foreignObject.',
      errorEncoderUnavailable:
        'Este navegador no puede codificar {format} y el códec local no pudo iniciarse.',
      errorCancelled: 'El procesamiento fue cancelado.',
      tryAnotherFile: 'Elegir otro archivo',
      editor: {
        tabCrop: 'Recortar',
        tabRotate: 'Rotar',
        tabResize: 'Redimensionar',
        tabWatermark: 'Marca de agua',
        tabExport: 'Exportar',
        tabsLabel: 'Controles del editor de fotos',
        sourceLabel: 'Original',
        outputLabel: 'Salida',
        resetPhoto: 'Restablecer foto',
        backToTool: 'Volver a {tool}',
        continuedFromNotice: 'Editando localmente tu imagen procesada desde {tool}.',
        cropAspectSquare: 'Cuadrado (1:1)',
        cropAspect43: '4:3',
        cropAspect169: '16:9',
        cropHint: 'Elige una proporción o mueve el recuadro sobre la vista previa y luego aplica el recorte.',
        applyCrop: 'Aplicar recorte',
        resetCropSelection: 'Marco completo',
        appliedStepsLabel: 'Ediciones aplicadas',
        rotateHint: 'Rota 90° a la izquierda o derecha. El ancho y alto se actualizan al instante.',
        currentDimensionsLabel: 'Dimensiones actuales',
        resizeHint: 'Define las dimensiones finales en píxeles usando la foto ya recortada y rotada.',
        finalOutputDimensionsLabel: 'Dimensiones finales de salida',
        resetDimensions: 'Usar tamaño actual',
        watermarkHint: 'Añade texto o un logotipo. El tamaño y los márgenes coinciden en la descarga.',
        watermarkPlaceholder: 'Escribe tu marca de agua (ej. ZunifyImage)',
        watermarkSizeLabel: 'Tamaño (%)',
        watermarkPlacementLabel: 'Posición en esquina',
        watermarkRemoveOverlay: 'Quitar imagen',
        anchorTopLeft: 'Arriba izq.',
        anchorTopRight: 'Arriba der.',
        anchorBottomLeft: 'Abajo izq.',
        anchorBottomRight: 'Abajo der.',
        anchorCenter: 'Centro',
        exportHint: 'Renderiza desde la imagen original en el mismo orden exacto que ves en pantalla.',
        exportFilenameLabel: 'Nombre de descarga',
        exportReadyTitle: 'Lista para descargar',
        exportButton: 'Exportar foto editada',
        exportingButton: 'Exportando en local...',
        downloadEdited: 'Descargar',
        pngTransparencyPreserved: 'La exportación PNG conserva la transparencia original.',
        jpgTransparencyFillNotice:
          'Se detectó transparencia. JPG no admite transparencia; elige un color de fondo abajo.',
        multiFrameWarningTitle: 'Imagen con varios fotogramas detectada ({frames} fotogramas)',
        multiFrameWarningBody:
          'Este archivo tiene varios fotogramas. Al editar y exportar se genera una sola imagen fija y se descarta la animación o los demás fotogramas. Elige un fotograma o reemplaza el archivo.',
        multiFrameContinue: 'Continuar con el fotograma #{frame}',
        multiFrameReplace: 'Cancelar / elegir otro archivo',
        projectTitleLabel: 'Título del proyecto',
        projectTitlePlaceholder: 'Proyecto sin título',
        saveProject: 'Guardar proyecto',
        savingProject: 'Guardando...',
        saveAsNewProject: 'Guardar como nuevo',
        savedStatus: 'Guardado (rev {rev})',
        unsavedChanges: 'Cambios sin guardar',
        uploadingAssets: 'Subiendo imagen original en privado...',
        loadingProject: 'Cargando proyecto guardado...',
        reopenNotice: 'Editando proyecto guardado · Los cambios quedan en local hasta que pulses Guardar proyecto.',
        conflictTitle: 'Hay una versión más reciente guardada en otra pestaña',
        conflictBody:
          'Este proyecto se modificó en otra sesión mientras editabas. Recarga la última versión o guarda tus cambios actuales como un proyecto nuevo.',
        conflictReloadLatest: 'Recargar última versión',
        conflictSaveAsNew: 'Guardar mis cambios como proyecto nuevo',
        guestSaveTitle: 'Inicia sesión para guardar este proyecto',
        guestSaveBody:
          'Tu foto y tus ediciones actuales permanecen en memoria mientras inicias sesión o creas tu cuenta.',
        cloudUnavailableInline:
          'El guardado en la nube no está disponible hasta configurar las credenciales de Neon y Uploadthing. La edición y descarga local siguen funcionando con normalidad.',
      },
    },
    guides: {
      pageTitle: 'Guías Prácticas de Imagen — ZunifyImage',
      metaDescription:
        'Guías claras para elegir entre JPEG/PNG/WebP/AVIF, comprimir por debajo de un límite en KB, redimensionar sin deformar, transparencia, HEIC y eliminar GPS.',
      heading: 'Guías prácticas de imagen',
      subheading:
        'Referencias concretas para resolver tareas cotidianas de imagen, enlazadas directamente a cada herramienta local.',
      readGuide: 'Leer guía',
      backToGuides: 'Todas las guías',
      openMatchingTool: 'Abrir herramienta configurada',
      exampleHeading: 'Ejemplo resuelto',
      keyTakeaways: 'Reglas clave',
      readingTimeUnit: 'min de lectura',
    },
    consent: {
      bannerTitle: 'Preferencias de cookies y anuncios',
      bannerBody:
        'El procesamiento de imágenes se ejecuta en tu navegador sin subir archivos. Los anuncios opcionales de Onclicka solo se cargan si aceptas, y los espacios privados permanecen aislados de los scripts publicitarios.',
      accept: 'Aceptar',
      decline: 'Rechazar',
      manage: 'Preferencias',
      currentStatusLabel: 'Preferencia actual',
      statusAccepted: 'Aceptado (anuncios opcionales de Onclicka permitidos)',
      statusDeclined: 'Rechazado (cero solicitudes de anuncios o analítica)',
      statusUnset: 'Sin elegir (cero solicitudes de anuncios o analítica)',
      preferencesTitle: 'Preferencias de Cookies y Publicidad',
      preferencesIntro:
        'Controla si los anuncios gráficos y slider opcionales de Onclicka pueden cargarse. Tu procesamiento local permanece privado en tu navegador y las páginas de cuenta, inicio de sesión y editor mantienen aislados los scripts publicitarios.',
      workspaceIsolationNote:
        'Todo el procesamiento local ocurre en tu navegador; en herramientas, el Editor de fotos, inicio de sesión y páginas de cuenta, los espacios publicitarios se cargan exclusivamente en marcos aislados sin acceso a contraseñas, cookies, archivos ni estado del editor.',
      withdrawReloadNote:
        'Rechazar o retirar el consentimiento recarga la página actual para asegurar que ningún script previo permanezca activo.',
    },
    legal: {
      aboutTitle: 'Acerca de ZunifyImage',
      contactTitle: 'Contacto de ZunifyImage',
      privacyTitle: 'Política de Privacidad',
      termsTitle: 'Términos de Uso',
      cookiesTitle: 'Preferencias de Cookies',
      supportEmailLabel: 'Correo de soporte',
      mailtoCta: 'Escribir a zunifytechllc@gmail.com',
      notFoundTitle: 'Página o herramienta no encontrada',
      notFoundBody:
        'La página o herramienta que solicitaste no existe en ZunifyImage. Explora el directorio o vuelve al inicio.',
      notFoundBackHome: 'Ir al inicio',
      notFoundBrowseTools: 'Ver todas las herramientas',
    },
    footer: {
      toolsHeading: 'Herramientas populares',
      guidesHeading: 'Guías',
      companyHeading: 'ZunifyImage',
      privacyNote:
        'Las herramientas en modo invitado se ejecutan en tu navegador. Los archivos solo se guardan en privado si inicias sesión y eliges Subir o Guardar proyecto.',
    },
    account: {
      signInTitle: 'Inicia sesión en ZunifyImage',
      signInSubtitle: 'Accede a tu biblioteca privada de imágenes y reabre proyectos editables.',
      signUpTitle: 'Crea una cuenta en ZunifyImage',
      signUpSubtitle: 'Guarda tus imágenes originales en privado y retoma tus proyectos cuando quieras.',
      forgotTitle: 'Restablece tu contraseña',
      forgotSubtitle: 'Solicita un correo de recuperación o aplica un código de restablecimiento.',
      emailLabel: 'Correo electrónico',
      passwordLabel: 'Contraseña',
      nameLabel: 'Nombre visible (opcional)',
      newPasswordLabel: 'Nueva contraseña (mín. 8 caracteres)',
      resetTokenLabel: 'Código de restablecimiento',
      signInButton: 'Iniciar sesión',
      signingInButton: 'Iniciando sesión...',
      signUpButton: 'Crear cuenta',
      signingUpButton: 'Creando cuenta...',
      sendResetButton: 'Enviar correo de recuperación',
      confirmResetButton: 'Actualizar contraseña',
      forgotPasswordLink: '¿Olvidaste tu contraseña?',
      noAccountPrompt: '¿Necesitas una cuenta?',
      haveAccountPrompt: '¿Ya tienes cuenta?',
      backToSignIn: 'Volver a iniciar sesión',
      resetSentMessage: 'Si existe una cuenta con ese correo, enviamos un enlace para restablecer la contraseña.',
      resetSuccessMessage: 'Contraseña actualizada. Ya puedes iniciar sesión con tu nueva contraseña.',
      signedOutNotice: 'Has cerrado sesión.',
      unavailableTitle: 'Las cuentas y el almacenamiento en la nube aún no están configurados',
      unavailableBody:
        'Este entorno todavía no tiene configuradas las credenciales de Neon PostgreSQL, Neon Auth o Uploadthing. No se guardarán datos en la nube hasta que el propietario agregue las variables de entorno requeridas.',
      unavailableGuestHint:
        'Todas las 58 herramientas locales del navegador y el Editor de fotos siguen funcionando en tu dispositivo ahora mismo.',
      missingEnvLabel: 'Variables de servidor pendientes',
      projectsTitle: 'Mis proyectos',
      projectsSubtitle: 'Reabre proyectos editables del Editor de fotos con su imagen original y pasos de edición.',
      projectsEmptyTitle: 'Aún no tienes proyectos guardados',
      projectsEmptyBody: 'Abre una foto en el Editor de fotos, aplica cambios y pulsa Guardar proyecto.',
      newProjectCta: 'Abrir editor de fotos',
      openInEditor: 'Abrir en el editor',
      renameAction: 'Renombrar',
      saveRename: 'Guardar título',
      cancelAction: 'Cancelar',
      deleteAction: 'Eliminar',
      deleteProjectConfirmTitle: '¿Eliminar proyecto guardado?',
      deleteProjectConfirmBody:
        'Esto elimina el proyecto guardado y sus pasos de edición. Tu imagen original permanece segura en Mis imágenes salvo que la elimines allí.',
      deleteProjectConfirmButton: 'Eliminar proyecto',
      updatedLabel: 'Actualizado',
      revisionLabel: 'Rev',
      imagesTitle: 'Mis imágenes',
      imagesSubtitle: 'Imágenes originales privadas y logotipos de marca de agua guardados en tu cuenta.',
      imagesUploadCta: 'Subir imagen',
      imagesUploading: 'Subiendo en privado...',
      imagesSupportedHint: 'Formatos admitidos en la nube privada: JPEG, PNG, WebP, GIF, BMP, AVIF, HEIC (hasta 25 MB, 48 MP).',
      imagesEmptyTitle: 'Aún no has subido imágenes',
      imagesEmptyBody: 'Sube una foto original aquí o pulsa Guardar proyecto dentro del Editor de fotos.',
      usedByProjectsLabel: 'Usada en {count} proyecto(s)',
      deleteImageConfirmTitle: '¿Eliminar imagen permanentemente?',
      deleteImageConfirmBody: 'Esto elimina definitivamente la imagen de tu almacenamiento privado.',
      deleteImageInUseTitle: 'Esta imagen se usa en proyectos guardados',
      deleteImageInUseBody:
        'Para eliminar esta imagen también deben eliminarse los proyectos listados abajo para no dejar ningún proyecto roto.',
      deleteImageAndProjectsButton: 'Eliminar proyecto(s) y la imagen',
      signInRequiredTitle: 'Inicia sesión para ver tu biblioteca privada',
      signInRequiredBody: 'Inicia sesión o crea una cuenta para ver tus proyectos guardados e imágenes subidas.',
      retryButton: 'Reintentar',
      loadingLabel: 'Cargando...',
      modalSignInTab: 'Iniciar sesión',
      modalSignUpTab: 'Crear cuenta',
      modalKeepEditsNote: 'Tu foto y ediciones actuales permanecen en memoria y se guardarán al iniciar sesión.',
    },
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
