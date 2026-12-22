/** Generic page wrapper for server-side-paged list endpoints (order history, referred orders).
 * totalCount is the count across every row matching the current filters, not just items.length,
 * so the UI can work out how many pages exist. */
export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  primaryImageUrl?: string;
  /** Which color the primaryImageUrl itself is tagged with on the backend - pass this
   * through to the product detail page as ?color= so it opens on the same color the
   * card was showing, instead of defaulting to whichever color is first among the
   * product's variants. */
  primaryColorLookupId?: number;
  price: number;
  discountPrice?: number;
  brandName?: string;
  inStock: boolean;
  isUnisex: boolean;
  averageRating?: number;
  reviewCount?: number;
  isBestseller?: boolean;
  /** Sum of active-variant stock across the whole product - only used to drive the "Only N
   * left" urgency badge below a low-stock threshold, never shown as an exact number elsewhere. */
  totalStockQty: number;
}

export interface ProductImage {
  detailUrl: string;
  cardUrl: string;
  thumbUrl: string;
  colorLookupId?: number;
}

export interface ProductVariant {
  id: string;
  size?: string;
  colorLookupId?: number;
  color?: string;
  colorHex?: string;
  price: number;
  stockQty: number;
  isActive: boolean;
  /** When true, this variant can still be added to cart/checkout at stockQty <= 0 - the
   * product page shows a "Pre-order" button (with preorderEta, if set) instead of "Out of
   * stock". See CartController/OrdersController for the matching backend gate. */
  allowPreorder: boolean;
  preorderEta?: string;
}

export interface ProductDetail {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description?: string;
  brandName?: string;
  categoryNames: string[];
  isUnisex: boolean;
  basePrice: number;
  discountPrice?: number;
  images: ProductImage[];
  variants: ProductVariant[];
  /** Free text, e.g. "95% Cotton, 5% Elastane - Machine wash cold" - shown in its own
   * "Fabric & Care" section near the description. Undefined/empty hides that section. */
  fabricDetails?: string;
  /** Undefined when the product has no visible reviews yet - see ProductsController.GetBySlug. */
  averageRating?: number;
  reviewCount?: number;
}

export interface CartItem {
  cartItemId: string;
  variantId: string;
  productSlug: string;
  productName: string;
  size?: string;
  color?: string;
  colorLookupId?: number;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
  availableStock: number;
}

export interface CartSummary {
  cartId: string;
  items: CartItem[];
  subtotal: number;
}

export interface AuthenticatedUser {
  id: string;
  phone: string;
  email?: string;
  fullName?: string;
  gender?: string;
}

export interface Country {
  id: number;
  isoCode: string;
  name: string;
  dialCode: string;
  flagEmoji?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parentCategoryId?: number;
  isActive: boolean;
}

export interface LookupValue {
  id: number;
  code: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
  swatchHex?: string;
}

/** A brand actually represented among products in the current category/search context -
 * unlike LookupValue, a brand has no code/sortOrder/swatch, just an id and display name. */
export interface BrandOption {
  id: number;
  name: string;
}

export interface ProductFilterOptions {
  minPrice: number;
  maxPrice: number;
  colors: LookupValue[];
  sizes: LookupValue[];
  brands: BrandOption[];
}

export interface SearchMatch {
  label: string;
  type: 'category' | 'brand' | 'color';
  count: number;
  categorySlug?: string;
  colorId?: number;
  swatchHex?: string;
}

export interface SearchPreviewProduct {
  name: string;
  slug: string;
  primaryImageUrl?: string;
  price: number;
  discountPrice?: number;
}

export interface SearchSuggestions {
  query: string;
  totalCount: number;
  matches: SearchMatch[];
  products: SearchPreviewProduct[];
}

export interface ReturnableOrderItem {
  orderItemId: string;
  orderId: string;
  orderNumber: string;
  productName: string;
  size?: string;
  color?: string;
  lineTotal: number;
  placedAt: string;
  alreadyRequested: boolean;
  productId: string;
  variantId: string;
}

export interface ExchangeVariantOption {
  variantId: string;
  size?: string;
  color?: string;
  stockQty: number;
  allowPreorder: boolean;
}

export interface ReturnRequestSummary {
  id: string;
  orderNumber: string;
  productName: string;
  size?: string;
  color?: string;
  reason: string;
  description?: string;
  status: string;
  createdAt: string;
  photoUrls: string[];
  pickupStatus: string;
  pickupAwbCode?: string;
  pickupCourierName?: string;
  pickupScheduledAt?: string;
  type: 'RETURN' | 'EXCHANGE';
  exchangeToSize?: string;
  exchangeToColor?: string;
}

export type ReturnReason =
  | 'FAULTY'
  | 'WRONG_ITEM'
  | 'WRONG_SIZE'
  | 'OTHER';

// --- Refer & Earn -----------------------------------------------------------------

export interface ReferralBankDetail {
  accountHolderName: string;
  accountNumberMasked: string;
  ifsc: string;
}

export interface ReferralOrderRow {
  id: string;
  orderNumber: string;
  placedAt: string;
  orderDeliveryStatus: string;
  orderValue: number;
  commissionRate: number;
  commissionAmount: number;
  displayStatus: 'AWAITING_DELIVERY' | 'GRACE_PERIOD' | 'ELIGIBLE' | 'PAID' | 'CANCELLED';
  eligibleAt?: string;
  paidAt?: string;
}

export interface ReferralSummary {
  code: string;
  shareUrl: string;
  bankDetail?: ReferralBankDetail;
  totalEarned: number;
  pendingAmount: number;
  /** The CURRENT PAGE of referred orders only, per whatever date/order-ID filter is active -
   * see ordersTotalCount for the full filtered row count used to drive pagination. */
  orders: ReferralOrderRow[];
  ordersTotalCount: number;
}

export interface AdminReferralOrderRow {
  id: string;
  orderNumber: string;
  referrerName: string;
  referrerPhone: string;
  code: string;
  buyerName: string;
  buyerPhone: string;
  orderValue: number;
  commissionRate: number;
  commissionAmount: number;
  orderDeliveryStatus: string;
  deliveredAt?: string;
  eligibleAt?: string;
  displayStatus: string;
  needsClawback: boolean;
  paidAt?: string;
  payoutReference?: string;
  createdAt: string;
}

export interface AdminReferralBankDetail {
  accountHolderName: string;
  accountNumber: string;
  ifsc: string;
}

// --- Wishlist -----------------------------------------------------------------

export interface WishlistShareLink {
  token: string;
  url: string;
}

export interface ProductQuestion {
  id: string;
  questionText: string;
  answerText?: string;
  askedByName: string;
  createdAt: string;
  answeredAt?: string;
}

export interface WishlistItem {
  productId: string;
  name: string;
  slug: string;
  primaryImageUrl?: string;
  basePrice: number;
  discountPrice?: number;
  inStock: boolean;
  createdAt: string;
}

// --- Loyalty points ----------------------------------------------------------------

export interface LoyaltyBalance {
  balance: number;
  pointValue: number;
  minRedeem: number;
  earnDivisor: number;
  tier: 'BRONZE' | 'SILVER' | 'GOLD';
  lifetimeSpend: number;
  /** How much more the shopper needs to spend (lifetime) to reach the next tier up - null at Gold, the top tier. */
  nextTierSpend?: number;
  pointsMultiplier: number;
  alwaysFreeShipping: boolean;
}

export interface LoyaltyTransaction {
  id: number;
  type: 'EARNED' | 'REDEEMED' | 'ADJUSTED';
  points: number;
  description?: string;
  createdAt: string;
  orderNumber?: string;
}

// --- Gift cards / store credit ------------------------------------------------------

export interface GiftCardBalance {
  found: boolean;
  code?: string;
  balance: number;
  status?: 'PENDING_PAYMENT' | 'ACTIVE' | 'DISABLED';
  expiresAt?: string;
}

export interface GiftCardTransaction {
  id: number;
  type: 'ISSUED' | 'REDEEMED' | 'REFUNDED' | 'ADJUSTED';
  amount: number;
  description?: string;
  createdAt: string;
  orderNumber?: string;
}

export interface AdminGiftCardListItem {
  id: string;
  code: string;
  initialValue: number;
  balance: number;
  status: 'PENDING_PAYMENT' | 'ACTIVE' | 'DISABLED';
  recipientEmail?: string;
  recipientName?: string;
  purchasedByPhone?: string;
  expiresAt?: string;
  createdAt: string;
}

/** A card the current customer themselves purchased - see GiftCardsController.Mine(). */
export interface MyGiftCardListItem {
  id: string;
  code: string;
  initialValue: number;
  balance: number;
  status: 'PENDING_PAYMENT' | 'ACTIVE' | 'DISABLED';
  recipientEmail?: string;
  recipientName?: string;
  message?: string;
  expiresAt?: string;
  createdAt: string;
}

// --- Newsletter / marketing campaigns ------------------------------------------------

export interface AdminNewsletterSubscriber {
  id: string;
  email: string;
  status: 'SUBSCRIBED' | 'UNSUBSCRIBED';
  subscribedAt: string;
  unsubscribedAt?: string;
}

export interface AdminCampaignListItem {
  id: string;
  subject: string;
  audience: 'SUBSCRIBERS' | 'ALL_CUSTOMERS';
  status: 'DRAFT' | 'SENDING' | 'SENT';
  recipientCount: number;
  failedCount: number;
  createdAt: string;
  sentAt?: string;
}

export interface AdminCampaignDetail extends AdminCampaignListItem {
  body: string;
}

// --- Blog / lookbook CMS --------------------------------------------------------------

export interface BlogPostListItem {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  coverImageUrl?: string;
  category: 'BLOG' | 'LOOKBOOK';
  authorName?: string;
  publishedAt?: string;
}

export interface BlogPostDetail extends BlogPostListItem {
  body: string;
  tags?: string;
}

export interface AdminBlogPostListItem {
  id: string;
  title: string;
  slug: string;
  category: 'BLOG' | 'LOOKBOOK';
  status: 'DRAFT' | 'PUBLISHED';
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface AdminBlogPostDetail extends AdminBlogPostListItem {
  excerpt?: string;
  body: string;
  coverImageUrl?: string;
  authorName?: string;
  tags?: string;
}

// --- Feature flags / A/B testing ------------------------------------------------------

export interface FeatureFlagEvaluation {
  key: string;
  variant: string;
  enabled: boolean;
}

export interface AdminFeatureFlagListItem {
  id: string;
  key: string;
  description?: string;
  enabled: boolean;
  /** Comma-separated, parallel to weights, e.g. "control,variant-a" / "50,50" - edited as plain
   * text in the admin UI rather than a repeater, since a flag rarely has more than 2-3 variants. */
  variants: string;
  weights: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureFlagVariantStat {
  variant: string;
  assignments: number;
  exposures: number;
  conversions: number;
  conversionRate: number;
}

export interface AdminFeatureFlagStats {
  id: string;
  key: string;
  variants: FeatureFlagVariantStat[];
}
