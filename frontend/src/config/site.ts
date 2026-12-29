export const SITE_CONFIG = {
  domain: 'https://veritrust.es',
  name: 'VeriTrust',
  email: 'lucasvillarv@gmail.com',
  phone: '+34 604 11 26 28',

  // Holder of the service (LSSI art. 10), cited by the legal notice, terms and privacy policy.
  legal: {
    holder: 'Lucas del Villar Vázquez',
    nif: '54714499Y',
    address: 'Avenida Real de Pinto 87, Módulo 2, Nave Ñ, 28021 Madrid',
  },

  seo: {
    defaultTitle: 'Detector de desinformación médica con IA | VeriTrust',
    defaultDescription:
      'Comprueba bulos y noticias de salud con IA. VeriTrust verifica cada afirmación de un texto o enlace y cita sus fuentes científicas. Empieza gratis.',
    appDescription:
      'Detector de desinformación médica. Utiliza un sistema multiagente de IA para examinar textos, enlaces y documentos médicos, y contrasta cada afirmación con la literatura científica.',
    image: {
      url: '/images/og-1200x630.png',
      width: 1200,
      height: 630,
      alt: 'VeriTrust, detector de desinformación médica con IA',
    },
    logo: { url: '/images/logo-512x512.png', size: 512 },
  },
} as const;
