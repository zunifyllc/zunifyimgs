import type { Locale } from '@/lib/i18n/types';
import type { LocalizedText } from '@/lib/tools/types';

export interface GuideSection {
  heading: LocalizedText;
  paragraphs: { en: string[]; es: string[] };
}

export interface GuideDefinition {
  slug: string;
  readingMinutes: number;
  updatedAt: string;
  matchingToolSlug: string;
  matchingToolLabel: LocalizedText;
  title: LocalizedText;
  summary: LocalizedText;
  metaDescription: LocalizedText;
  keyRules: { en: string[]; es: string[] };
  exampleTitle: LocalizedText;
  exampleBody: LocalizedText;
  sections: GuideSection[];
}

export const GUIDES: readonly GuideDefinition[] = [
  {
    slug: 'choosing-jpeg-png-webp',
    readingMinutes: 4,
    updatedAt: '2026-11-26',
    matchingToolSlug: 'image-converter',
    matchingToolLabel: { en: 'Open Image Converter', es: 'Abrir Conversor de Imágenes' },
    title: {
      en: 'Choosing Between JPEG, PNG, WebP, and AVIF',
      es: 'Cómo elegir entre JPEG, PNG, WebP y AVIF',
    },
    summary: {
      en: 'Pick the right image format based on photo detail, transparency, compatibility, and file size.',
      es: 'Elige el formato de imagen adecuado según detalle fotográfico, transparencia, compatibilidad y tamaño.',
    },
    metaDescription: {
      en: 'Practical comparison of JPEG, PNG, WebP, and AVIF with concrete file-size examples and when to use each format.',
      es: 'Comparativa práctica entre JPEG, PNG, WebP y AVIF con ejemplos reales de tamaño y cuándo usar cada formato.',
    },
    keyRules: {
      en: [
        'Use WebP (80–85% quality) as the modern web default for both photos and transparent graphics.',
        'Use JPEG when maximum compatibility with older desktop apps, email clients, or upload portals is required.',
        'Use PNG when you need lossless edges, sharp UI screenshots, or alpha transparency without lossy artifacts.',
        'Use AVIF when smallest byte size matters most for modern browsers and slightly slower local encoding is acceptable.',
      ],
      es: [
        'Usa WebP (calidad 80–85 %) como estándar moderno para la web tanto en fotos como en gráficos transparentes.',
        'Usa JPEG cuando necesites máxima compatibilidad con programas antiguos, correo o formularios.',
        'Usa PNG cuando necesites nitidez sin pérdida, capturas de interfaz o transparencia limpia.',
        'Usa AVIF cuando priorices el menor peso posible en navegadores modernos.',
      ],
    },
    exampleTitle: {
      en: 'Converting a 1600×1200 product photo for an online store',
      es: 'Convertir una foto de producto de 1600×1200 para una tienda en línea',
    },
    exampleBody: {
      en: 'Start with a 2.1 MB camera PNG or high-bitrate JPEG. Exporting as WebP at 82% quality typically produces a ~190 KB image while preserving clean edges. If the marketplace requires .jpg, convert to JPEG at 84% quality for ~260 KB with universal compatibility.',
      es: 'Partiendo de un PNG de 2,1 MB o un JPEG pesado, exportar a WebP al 82 % suele producir ~190 KB con bordes nítidos. Si la plataforma exige .jpg, exporta a JPEG al 84 % (~260 KB) para compatibilidad total.',
    },
    sections: [
      {
        heading: { en: 'When JPEG is still the safest choice', es: 'Cuándo JPEG sigue siendo la opción más segura' },
        paragraphs: {
          en: [
            'JPEG remains the universal standard for continuous-tone photographs—portraits, landscapes, and scanned receipts—especially when sending attachments or uploading to government and job portals that reject newer formats.',
            'Because JPEG does not carry an alpha channel, transparent PNGs must be flattened onto a chosen matte color (usually white) before saving.',
          ],
          es: [
            'JPEG sigue siendo el estándar universal para fotografías con degradados suaves, especialmente al enviar adjuntos o subir archivos a portales que rechazan formatos recientes.',
            'Como JPEG no admite canal alfa, las imágenes PNG transparentes deben aplanarse sobre un color de fondo (normalmente blanco) antes de guardarlas.',
          ],
        },
      },
      {
        heading: { en: 'When PNG beats lossy formats', es: 'Cuándo PNG supera a los formatos con pérdida' },
        paragraphs: {
          en: [
            'Text overlays, flat illustrations, UI screenshots, and logos with transparent cutouts suffer ringing artifacts in JPEG. PNG stores pixels losslessly, and indexed palette quantization (e.g. 128 colors) can cut PNG file size sharply without blurring text.',
          ],
          es: [
            'Los textos, diagramas, capturas de interfaz y logotipos con transparencia muestran artefactos en JPEG. PNG conserva la nitidez sin pérdida, y la cuantización de paleta (por ejemplo 128 colores) reduce su tamaño sin difuminar el texto.',
          ],
        },
      },
      {
        heading: { en: 'WebP and AVIF for web performance', es: 'WebP y AVIF para rendimiento web' },
        paragraphs: {
          en: [
            'WebP supports both lossy and lossless compression plus full alpha transparency, making it an easy drop-in replacement for most web JPEG and PNG files. AVIF goes even further on photographic compression using AV1 coding.',
          ],
          es: [
            'WebP admite compresión con o sin pérdida además de transparencia completa, siendo un reemplazo directo de JPEG y PNG en la web. AVIF logra archivos aún más compactos mediante codificación AV1.',
          ],
        },
      },
    ],
  },
  {
    slug: 'reduce-image-under-size-limit',
    readingMinutes: 4,
    updatedAt: '2026-11-26',
    matchingToolSlug: 'compress-to-200kb',
    matchingToolLabel: { en: 'Open Compress to 200 KB', es: 'Abrir Comprimir a 200 KB' },
    title: {
      en: 'How to Reduce an Image Below 100 KB, 200 KB, or 500 KB',
      es: 'Cómo reducir una imagen por debajo de 100 KB, 200 KB o 500 KB',
    },
    summary: {
      en: 'Hit strict portal file-size limits cleanly by adjusting quality first and only scaling dimensions when required.',
      es: 'Cumple límites estrictos de tamaño ajustando primero la calidad y reduciendo dimensiones solo si es necesario.',
    },
    metaDescription: {
      en: 'Step-by-step guide to shrinking photos under 100 KB, 200 KB, or 500 KB without ruining small text or distorting dimensions.',
      es: 'Guía paso a paso para reducir fotos por debajo de 100 KB, 200 KB o 500 KB sin arruinar texto ni deformar la imagen.',
    },
    keyRules: {
      en: [
        'Check whether the portal counts decimal KB (1 KB = 1,000 bytes) or KiB (1,024 bytes); ZunifyImage uses decimal KB consistently.',
        'Always try quality reduction first before shrinking pixel dimensions.',
        'Inspect small text and faces at 100% zoom before downloading.',
        'If the file is already smaller than the limit, leave it untouched to avoid generational quality loss.',
      ],
      es: [
        'Comprueba si el portal usa KB decimales (1 KB = 1.000 bytes) o KiB; ZunifyImage usa KB decimales en todo el sitio.',
        'Prueba siempre ajustar la calidad antes de reducir píxeles.',
        'Inspecciona textos pequeños y rostros al 100 % antes de descargar.',
        'Si el archivo ya pesa menos que el límite, evita recomprimirlo.',
      ],
    },
    exampleTitle: {
      en: 'Shrinking a 1.4 MB smartphone photo to fit a 200 KB upload form',
      es: 'Reducir una foto móvil de 1,4 MB para un formulario con límite de 200 KB',
    },
    exampleBody: {
      en: 'Open the 1.4 MB JPEG in Compress to 200 KB. ZunifyImage first searches JPEG quality down to a sensible floor. If the 4000×3000 resolution still weighs 260 KB at low quality, enable optional dimension scaling so it steps down cleanly (for example to ~1800×1350) and lands comfortably under 200 KB with crisp detail.',
      es: 'Abre el JPEG de 1,4 MB en Comprimir a 200 KB. ZunifyImage busca primero la mejor calidad JPEG. Si una foto de 4000×3000 aún supera 200 KB, activa el ajuste de dimensiones para bajar resolución suavemente y quedar por debajo de 200 KB con buena nitidez.',
    },
    sections: [
      {
        heading: { en: 'Why quality-first beats aggressive resizing', es: 'Por qué probar calidad primero es mejor' },
        paragraphs: {
          en: [
            'Most camera JPEGs are saved at 92–97% quality with embedded thumbnails and metadata. Stripping unused metadata and stepping quality to 75–82% often cuts file size by half without changing a single pixel of resolution.',
          ],
          es: [
            'La mayoría de los JPEG de cámara se guardan al 92–97 % de calidad con miniaturas y metadatos incrustados. Limpiar metadatos y bajar calidad al 75–82 % suele reducir el peso a la mitad sin perder resolución.',
          ],
        },
      },
      {
        heading: { en: 'When to allow dimension scaling', es: 'Cuándo permitir reducir dimensiones' },
        paragraphs: {
          en: [
            'A 12-megapixel photo cannot always fit inside 100 KB at full resolution without heavy blocky artifacts. Allowing proportional scaling lets the encoder preserve clean visual detail at a practical web resolution such as 1200 px wide.',
          ],
          es: [
            'Una foto de 12 megapíxeles no siempre cabe en 100 KB a resolución completa sin bloques visibles. Permitir escalado proporcional mantiene un resultado limpio a un tamaño práctico como 1200 px de ancho.',
          ],
        },
      },
    ],
  },
  {
    slug: 'resize-without-stretching',
    readingMinutes: 3,
    updatedAt: '2026-11-26',
    matchingToolSlug: 'resize-image',
    matchingToolLabel: { en: 'Open Resize Image', es: 'Abrir Redimensionar Imagen' },
    title: {
      en: 'Resizing Images Without Stretching or Distortion',
      es: 'Redimensionar imágenes sin estirar ni deformar',
    },
    summary: {
      en: 'Understand the difference between aspect-locked resize, fit-to-box, fill-and-crop, and pad-to-size.',
      es: 'Entiende cuándo usar bloqueo de proporción, encajar en caja, rellenar con recorte o añadir márgenes.',
    },
    metaDescription: {
      en: 'Learn how to change image dimensions cleanly without stretching faces or logos using Fit, Fill-and-Crop, and Pad-to-Size.',
      es: 'Aprende a cambiar dimensiones de imágenes sin deformar rostros ni logotipos usando Encajar, Recortar o Rellenar.',
    },
    keyRules: {
      en: [
        'Keep Aspect Ratio Lock enabled whenever entering a single target width or height.',
        'Use Fit Inside Box when you have maximum dimensions and never want cropping.',
        'Use Fill and Crop when you must hit an exact rectangle (like 1280×720) with no borders.',
        'Use Pad to Exact Size when you need exact square/rectangular dimensions while keeping 100% of the subject visible.',
      ],
      es: [
        'Mantén bloqueada la relación de aspecto al cambiar ancho o alto.',
        'Usa Encajar en caja si tienes medidas máximas y no quieres recortar.',
        'Usa Rellenar y recortar cuando necesites un rectángulo exacto (como 1280×720) sin bordes.',
        'Usa Rellenar lienzo si necesitas medidas exactas sin recortar nada del sujeto.',
      ],
    },
    exampleTitle: {
      en: 'Turning a 1600×1200 (4:3) photo into a 1280×720 (16:9) thumbnail',
      es: 'Adaptar una foto 1600×1200 (4:3) a una miniatura de 1280×720 (16:9)',
    },
    exampleBody: {
      en: 'Because 4:3 and 16:9 have different aspect ratios, forcing exact pixels without locking stretches the photo horizontally. Instead, pick Fill-and-Crop at 1280×720 to trim top/bottom edges cleanly, or pick Pad-to-Size at 1280×720 to add side borders with zero cropping.',
      es: 'Como 4:3 y 16:9 tienen proporciones distintas, forzar píxeles sin bloqueo estira la imagen. Elige Rellenar y recortar a 1280×720 para recortar ligeramente arriba y abajo, o Rellenar lienzo para añadir márgenes laterales sin recortar.',
    },
    sections: [
      {
        heading: { en: 'Avoiding accidental upscaling', es: 'Cómo evitar ampliaciones innecesarias' },
        paragraphs: {
          en: [
            'When fitting a small 600×400 icon inside a 1000×1000 maximum box, leaving "Allow upscaling" off keeps the image crisp at 600×400 instead of softening it by stretching pixels upward.',
          ],
          es: [
            'Al encajar una imagen de 600×400 dentro de una caja de 1000×1000, dejar desactivada la ampliación conserva su nitidez en 600×400 en lugar de suavizarla estirando píxeles.',
          ],
        },
      },
    ],
  },
  {
    slug: 'preserve-transparent-background',
    readingMinutes: 3,
    updatedAt: '2026-11-26',
    matchingToolSlug: 'png-to-webp',
    matchingToolLabel: { en: 'Open PNG to WebP', es: 'Abrir PNG a WebP' },
    title: {
      en: 'Preserving a Transparent Background When Converting Images',
      es: 'Cómo conservar el fondo transparente al convertir imágenes',
    },
    summary: {
      en: 'Know which formats retain alpha transparency and how to preview matte fills when JPEG is mandatory.',
      es: 'Descubre qué formatos conservan el canal alfa y cómo elegir el color de fondo cuando JPEG es obligatorio.',
    },
    metaDescription: {
      en: 'Keep transparent backgrounds intact across PNG, WebP, AVIF, and SVG conversions—or preview clean matte colors for JPEG.',
      es: 'Mantén fondos transparentes al convertir entre PNG, WebP, AVIF y SVG, o previsualiza el color de relleno para JPEG.',
    },
    keyRules: {
      en: [
        'PNG, WebP, and AVIF preserve transparent pixels; JPEG and standard BMP do not.',
        'Toggle the checkerboard preview in ZunifyImage to confirm whether edges are genuinely transparent or solid white.',
        'If a destination requires JPEG, pick a matte fill color matching the page background where the image will appear.',
      ],
      es: [
        'PNG, WebP y AVIF conservan píxeles transparentes; JPEG y BMP estándar no.',
        'Activa la cuadrícula transparente en ZunifyImage para verificar que el fondo sea transparente y no blanco sólido.',
        'Si necesitas exportar a JPEG, elige un color de fondo igual al de la página donde irá la imagen.',
      ],
    },
    exampleTitle: {
      en: 'Converting a transparent company logo PNG for both web and email',
      es: 'Convertir un logotipo PNG transparente para web y correo electrónico',
    },
    exampleBody: {
      en: 'For your website header, convert the PNG to WebP—alpha transparency survives cleanly at a fraction of the byte size. For a legacy form that only accepts JPG, use PNG to JPG and choose #FFFFFF (or your dark header hex) so antialiased edges blend smoothly instead of turning black.',
      es: 'Para tu web, convierte el PNG a WebP conservando toda la transparencia con mucho menos peso. Si un formulario exige JPG, usa PNG a JPG y elige #FFFFFF (o el color de tu fondo) para evitar bordes negros.',
    },
    sections: [
      {
        heading: { en: 'Why transparent PNGs sometimes turn black in other tools', es: 'Por qué los PNG transparentes a veces salen negros' },
        paragraphs: {
          en: [
            'Transparent pixels often store RGB value (0, 0, 0) with alpha 0. If a converter discards alpha without compositing over a background fill, those areas become solid black. ZunifyImage detects transparency automatically and lets you pick and preview the matte color before export.',
          ],
          es: [
            'Los píxeles transparentes suelen guardar RGB (0, 0, 0) con alfa 0. Si un conversor descarta el canal alfa sin rellenar un fondo, aparecen zonas negras. ZunifyImage detecta la transparencia y te deja previsualizar el color de relleno.',
          ],
        },
      },
    ],
  },
  {
    slug: 'convert-iphone-heic-images',
    readingMinutes: 4,
    updatedAt: '2026-11-26',
    matchingToolSlug: 'heic-to-jpg',
    matchingToolLabel: { en: 'Open HEIC to JPG', es: 'Abrir HEIC a JPG' },
    title: {
      en: 'Converting an iPhone HEIC Photo Locally Without Uploading',
      es: 'Cómo convertir una foto HEIC de iPhone en local sin subirla',
    },
    summary: {
      en: 'Convert Apple HEIC/HEIF photos to JPEG, PNG, or WebP directly in your browser using self-hosted libheif WebAssembly.',
      es: 'Convierte fotos HEIC/HEIF de Apple a JPEG, PNG o WebP directamente en tu navegador con libheif WebAssembly local.',
    },
    metaDescription: {
      en: 'Convert iPhone HEIC and HEIF images to JPG, PNG, or WebP privately on your device without uploading personal photos.',
      es: 'Convierte imágenes HEIC y HEIF del iPhone a JPG, PNG o WebP de forma privada en tu dispositivo sin subir fotos.',
    },
    keyRules: {
      en: [
        'HEIC uses HEVC compression inside an ISO container; many desktop browsers cannot decode it natively without a WebAssembly decoder.',
        'ZunifyImage loads a self-hosted libheif WebAssembly module only when you open a HEIC tool or file.',
        'Choose JPG for universal compatibility, WebP for web publishing, or PNG for lossless editing.',
      ],
      es: [
        'HEIC usa compresión HEVC en un contenedor ISO; muchos navegadores necesitan un decodificador WebAssembly local.',
        'ZunifyImage carga el módulo WebAssembly libheif propio únicamente cuando abres una herramienta o archivo HEIC.',
        'Elige JPG para compatibilidad universal, WebP para la web o PNG para edición sin pérdida.',
      ],
    },
    exampleTitle: {
      en: 'Converting an iPhone travel photo from .heic to .jpg on a laptop',
      es: 'Convertir una foto de viaje .heic del iPhone a .jpg en un portátil',
    },
    exampleBody: {
      en: 'Open HEIC to JPG, select IMG_4821.HEIC from your folder, and wait ~1 second while libheif decodes the image locally. Orientation is applied upright automatically; download IMG_4821.jpg verified and ready to attach.',
      es: 'Abre HEIC a JPG, selecciona IMG_4821.HEIC desde tu carpeta y espera un instante mientras libheif decodifica la imagen en local. La orientación se corrige automáticamente y descargas IMG_4821.jpg listo para usar.',
    },
    sections: [
      {
        heading: { en: 'Handling multi-image HEIC files', es: 'Archivos HEIC con varias imágenes' },
        paragraphs: {
          en: [
            'Some HEIC files store burst frames, depth maps, or alternate exposures inside one container. When ZunifyImage detects more than one image in a HEIC container, it alerts you and lets you select which frame to decode rather than silently discarding extras.',
          ],
          es: [
            'Algunos archivos HEIC guardan ráfagas o exposiciones múltiples en un solo contenedor. Cuando ZunifyImage detecta varias imágenes en un HEIC, te avisa y te permite elegir el fotograma en lugar de descartarlos en silencio.',
          ],
        },
      },
    ],
  },
  {
    slug: 'remove-location-metadata',
    readingMinutes: 4,
    updatedAt: '2026-11-26',
    matchingToolSlug: 'remove-metadata',
    matchingToolLabel: { en: 'Open Remove Metadata', es: 'Abrir Eliminar Metadatos' },
    title: {
      en: 'Removing Location (GPS) and Camera Metadata Before Sharing',
      es: 'Cómo eliminar metadatos de ubicación (GPS) y cámara antes de compartir',
    },
    summary: {
      en: 'Inspect hidden EXIF, GPS latitude/longitude, and device tags on your device and verify they are gone from the exported file.',
      es: 'Inspecciona etiquetas EXIF, latitud/longitud GPS y modelo de dispositivo en local y verifica su eliminación real.',
    },
    metaDescription: {
      en: 'Inspect and remove hidden GPS location and camera EXIF metadata from photos locally in your browser before sharing online.',
      es: 'Inspecciona y elimina ubicación GPS y metadatos EXIF de cámara localmente en tu navegador antes de publicar tus fotos.',
    },
    keyRules: {
      en: [
        'Smartphone photos frequently embed exact GPS latitude, longitude, altitude, capture time, and device model inside EXIF APP1 segments.',
        'Always inspect the file locally first so you know what was attached.',
        'ZunifyImage strips metadata by decoding upright pixels and re-encoding a clean file, then reparses the exported bytes to confirm GPS and EXIF tags are gone.',
      ],
      es: [
        'Las fotos de teléfono suelen incrustar latitud, longitud, altitud GPS, fecha y modelo de cámara en segmentos EXIF.',
        'Inspecciona primero el archivo localmente para saber qué contiene.',
        'ZunifyImage reconstruye el archivo limpio con la orientación aplicada y vuelve a analizar los bytes exportados para confirmar la eliminación.',
      ],
    },
    exampleTitle: {
      en: 'Cleaning a home-office photo before posting to a public forum',
      es: 'Limpiar una foto tomada en casa antes de subirla a un foro público',
    },
    exampleBody: {
      en: 'Load the photo in Remove Image Metadata. The inspector lists detected tags such as Make, Model, DateTimeOriginal, GPSLatitude, and GPSLongitude. Click "Remove metadata & verify output"—ZunifyImage exports a clean copy and confirms 0 remaining EXIF/GPS tags.',
      es: 'Carga la foto en Eliminar Metadatos. El inspector muestra etiquetas detectadas como Make, Model, DateTimeOriginal, GPSLatitude y GPSLongitude. Al pulsar "Eliminar metadatos y verificar salida", ZunifyImage exporta una copia limpia y confirma 0 etiquetas EXIF/GPS restantes.',
    },
    sections: [
      {
        heading: { en: 'What metadata removal does and does not hide', es: 'Qué oculta y qué no oculta borrar metadatos' },
        paragraphs: {
          en: [
            'Removing EXIF/GPS strips invisible header fields (location coordinates, lens info, software, timestamps). It does not blur street signs, license plates, or reflections inside the visible pixels—combine it with Crop or Blur when sensitive details appear in the scene itself.',
          ],
          es: [
            'Borrar EXIF/GPS elimina encabezados invisibles (coordenadas, cámara, software, fechas). No oculta carteles, matrículas ni reflejos visibles en la escena: combínalo con Recortar o Desenfocar si aparecen datos sensibles en la imagen.',
          ],
        },
      },
    ],
  },
] as const;

export function getGuideBySlug(slug: string): GuideDefinition | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function getLocalizedGuides(locale: Locale) {
  return GUIDES.map((g) => ({
    slug: g.slug,
    readingMinutes: g.readingMinutes,
    updatedAt: g.updatedAt,
    matchingToolSlug: g.matchingToolSlug,
    matchingToolLabel: g.matchingToolLabel[locale],
    title: g.title[locale],
    summary: g.summary[locale],
    metaDescription: g.metaDescription[locale],
    keyRules: g.keyRules[locale],
    exampleTitle: g.exampleTitle[locale],
    exampleBody: g.exampleBody[locale],
    sections: g.sections.map((s) => ({
      heading: s.heading[locale],
      paragraphs: s.paragraphs[locale],
    })),
  }));
}
