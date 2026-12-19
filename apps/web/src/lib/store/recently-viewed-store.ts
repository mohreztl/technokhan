import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Product } from '@technokhan/shared';

export const RECENTLY_VIEWED_LIMIT = 8;
export const RECENTLY_VIEWED_STORAGE_KEY = 'technokhan_recently_viewed';

/** Compact card-ready snapshot stored in localStorage so live DB products survive page navigations. */
function toRecentSnapshot(product: Product): Product {
  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku,
    name: product.name,
    nameEn: product.nameEn,
    description: '',
    descriptionEn: '',
    shortDescription: product.shortDescription,
    price: product.price,
    discountPrice: product.discountPrice,
    stock: product.stock,
    category: product.category,
    brand: product.brand,
    images: product.images.slice(0, 1),
    rating: product.rating,
    reviewCount: product.reviewCount,
    featured: product.featured,
    editorChoice: product.editorChoice,
    isActive: product.isActive,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

/** Returns unique newest-first product ids capped at the storefront history limit. */
export function recentIds(current: string[], id: string): string[] {
  return [id, ...current.filter((item) => item !== id)].slice(0, RECENTLY_VIEWED_LIMIT);
}

/** Returns unique newest-first product snapshots capped at the storefront history limit. */
export function recentItemsList(current: Product[], product: Product): Product[] {
  return [toRecentSnapshot(product), ...current.filter((item) => item.id !== product.id)].slice(
    0,
    RECENTLY_VIEWED_LIMIT
  );
}

/** Resolves persisted ids into display products, preserving history order. */
export function recentProducts(ids: string[], currentProductId: string, source: Product[]): Product[] {
  return ids
    .filter((id) => id !== currentProductId)
    .map((id) => source.find((product) => product.id === id))
    .filter((product): product is Product => product !== undefined);
}

export interface RecentlyViewedState {
  ids: string[];
  items: Product[];
  add: (productId: string) => void;
  addProduct: (product: Product) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

/** Persistent product-view history supporting both live DB product snapshots and legacy IDs. */
export const useRecentlyViewedStore = create<RecentlyViewedState>()(
  persist(
    (set) => ({
      ids: [],
      items: [],
      add: (id) => set((state) => ({ ids: recentIds(state.ids, id) })),
      addProduct: (product) =>
        set((state) => ({
          ids: recentIds(state.ids, product.id),
          items: recentItemsList(state.items, product),
        })),
      remove: (id) =>
        set((state) => ({
          ids: state.ids.filter((item) => item !== id),
          items: state.items.filter((item) => item.id !== id),
        })),
      clear: () => set({ ids: [], items: [] }),
    }),
    { name: RECENTLY_VIEWED_STORAGE_KEY, storage: createJSONStorage(() => localStorage), skipHydration: true }
  )
);

export function useRecentlyViewed() {
  const ids = useRecentlyViewedStore((state) => state.ids);
  const items = useRecentlyViewedStore((state) => state.items);
  const add = useRecentlyViewedStore((state) => state.add);
  const addProduct = useRecentlyViewedStore((state) => state.addProduct);
  const remove = useRecentlyViewedStore((state) => state.remove);
  const clear = useRecentlyViewedStore((state) => state.clear);
  return { ids, items, add, addProduct, remove, clear };
}
