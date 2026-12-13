import { ProductCategory, type Brand, type Category } from '../types';

export const CATEGORIES: Category[] = [
  { id: ProductCategory.CHARGERS, name: 'شارژرهای فوق سریع', description: 'شارژر GaN، شارژر بی‌سیم و تجهیزات شارژ ایمن', image: '/images/categories/chargers.webp' },
  { id: ProductCategory.HEADPHONES, name: 'هدفون و ایرباد', description: 'صداپردازی دقیق و نویزکنسلینگ برای تمرکز', image: '/images/categories/headphones.webp' },
  { id: ProductCategory.POWERBANKS, name: 'پاوربانک و مگ‌سیف', description: 'انرژی همراه با شارژ سریع و بدنه قابل اعتماد', image: '/images/categories/powerbanks.webp' },
  { id: ProductCategory.GAMING, name: 'گیمینگ و دسکتاپ', description: 'کیبورد، ماوس و تجهیزات دقیق برای میز کار', image: '/images/categories/gaming.webp' },
  { id: ProductCategory.WEARABLES, name: 'گجت‌های پوشیدنی', description: 'ساعت هوشمند و ابزارهای سلامت روی مچ', image: '/images/categories/wearables.webp' },
  { id: ProductCategory.CABLES, name: 'کابل، هاب و مبدل', description: 'اتصال پایدار با کابل کنفی و هاب حرفه‌ای', image: '/images/categories/cables.webp' },
];

export const BRANDS: Brand[] = [
  { id: 'samsung', name: 'Samsung', nameFa: 'سامسونگ', country: 'کره جنوبی', logo: '/images/brands/samsung.webp' },
  { id: 'ldnio', name: 'LDNIO', nameFa: 'الدی‌انو', country: 'چین', logo: '/images/brands/ldnio.webp' },
  { id: 'hiska', name: 'Hiska', nameFa: 'هیسکا', country: 'چین', logo: '/images/brands/hiska.webp' },
  { id: 'earldom', name: 'Earldom', nameFa: 'ارلدام', country: 'چین', logo: '/images/brands/earldom.webp' },
  { id: 'mcdodo', name: 'Mcdodo', nameFa: 'مک‌دودو', country: 'چین', logo: '/images/brands/mcdodo.webp' },
  { id: 'apple', name: 'Apple', nameFa: 'اپل', country: 'آمریکا', logo: '/images/brands/apple.webp' },
  { id: 'xiaomi', name: 'Xiaomi', nameFa: 'شیائومی', country: 'چین', logo: '/images/brands/xiaomi.webp' },
];

export const findCategory = (id: string): Category | undefined => CATEGORIES.find((category) => category.id === id);
