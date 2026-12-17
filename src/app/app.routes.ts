import { Routes } from '@angular/router';
import { customerAuthGuard, adminAuthGuard } from './core/guards/guards';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent), title: 'The Auth Fit' },
  { path: 'shop', loadComponent: () => import('./features/shop/shop.component').then(m => m.ShopComponent), title: 'Shop | The Auth Fit' },
  { path: 'product/:slug', loadComponent: () => import('./features/product-detail/product-detail.component').then(m => m.ProductDetailComponent) },
  { path: 'cart', loadComponent: () => import('./features/cart/cart.component').then(m => m.CartComponent), title: 'Your Bag | The Auth Fit' },
  { path: 'login', loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent), title: 'Sign In | The Auth Fit' },
  { path: 'signup', loadComponent: () => import('./features/signup/signup.component').then(m => m.SignupComponent), title: 'Create Account | The Auth Fit' },
  {
    path: 'checkout', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/checkout/checkout.component').then(m => m.CheckoutComponent), title: 'Checkout | The Auth Fit'
  },
  {
    path: 'gift-cards', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/gift-cards/gift-cards.component').then(m => m.GiftCardsComponent), title: 'Gift Cards | The Auth Fit'
  },
  {
    path: 'account/orders/:id', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/order-detail/order-detail.component').then(m => m.OrderDetailComponent), title: 'Track Order | The Auth Fit'
  },
  {
    path: 'account/profile', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent), title: 'My Profile | The Auth Fit'
  },
  {
    path: 'account/refer', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/refer-earn/refer-earn.component').then(m => m.ReferEarnComponent), title: 'Refer & Earn | The Auth Fit'
  },
  {
    path: 'account/wishlist', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/wishlist/wishlist.component').then(m => m.WishlistComponent), title: 'My Wishlist | The Auth Fit'
  },
  {
    path: 'account/loyalty', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/loyalty/loyalty.component').then(m => m.LoyaltyComponent), title: 'My Loyalty Points | The Auth Fit'
  },
  {
    path: 'account', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/account/account.component').then(m => m.AccountComponent), title: 'My Account | The Auth Fit'
  },
  {
    path: 'returns', canActivate: [customerAuthGuard],
    loadComponent: () => import('./features/returns/returns.component').then(m => m.ReturnsComponent), title: 'Returns | The Auth Fit'
  },

  // --- Policy pages -----------------------------------------------------------------
  {
    path: 'shipping-policy', data: { slug: 'shipping' },
    loadComponent: () => import('./features/policy-page/policy-page.component').then(m => m.PolicyPageComponent), title: 'Shipping Policy | The Auth Fit'
  },
  {
    path: 'returns-policy', data: { slug: 'returns' },
    loadComponent: () => import('./features/policy-page/policy-page.component').then(m => m.PolicyPageComponent), title: 'Returns & Refunds | The Auth Fit'
  },
  {
    path: 'privacy-policy', data: { slug: 'privacy' },
    loadComponent: () => import('./features/policy-page/policy-page.component').then(m => m.PolicyPageComponent), title: 'Privacy Policy | The Auth Fit'
  },
  {
    path: 'terms', data: { slug: 'terms' },
    loadComponent: () => import('./features/policy-page/policy-page.component').then(m => m.PolicyPageComponent), title: 'Terms & Conditions | The Auth Fit'
  },
  {
    path: 'contact',
    loadComponent: () => import('./features/contact/contact.component').then(m => m.ContactComponent), title: 'Contact Us | The Auth Fit'
  },
  {
    path: 'size-guide',
    loadComponent: () => import('./features/size-guide/size-guide.component').then(m => m.SizeGuideComponent), title: 'Size Guide | The Auth Fit'
  },
  {
    path: 'blog',
    loadComponent: () => import('./features/blog/blog.component').then(m => m.BlogComponent), title: 'Journal | The Auth Fit'
  },
  {
    path: 'blog/:slug',
    loadComponent: () => import('./features/blog-detail/blog-detail.component').then(m => m.BlogDetailComponent)
  },
  {
    // Public (no customerAuthGuard) - this is the "someone shared a link with me" view,
    // reachable by anyone with the token, not just the wishlist's own owner. Must match the
    // path WishlistController.ShareLink() builds its Url from.
    path: 'wishlist/shared/:token',
    loadComponent: () => import('./features/shared-wishlist/shared-wishlist.component').then(m => m.SharedWishlistComponent), title: 'Shared Wishlist | The Auth Fit'
  },
  {
    // Public (no customerAuthGuard) - reached from the unsubscribe link in marketing emails,
    // which carries only an opaque token, not a login. See NewsletterController.Unsubscribe.
    path: 'unsubscribe/:token',
    loadComponent: () => import('./features/unsubscribe/unsubscribe.component').then(m => m.UnsubscribeComponent), title: 'Unsubscribe | The Auth Fit'
  },

  // --- Admin area -----------------------------------------------------------------
  // Not referenced by any <a routerLink> in the public shell (navbar/footer). Only
  // reachable by typing the URL directly, per "admin login must not be on the public page".
  {
    path: 'secure-admin/login',
    loadComponent: () => import('./features/admin/admin-login/admin-login.component').then(m => m.AdminLoginComponent)
  },
  {
    path: 'secure-admin',
    canActivate: [adminAuthGuard],
    loadComponent: () => import('./features/admin/admin-dashboard/admin-shell.component').then(m => m.AdminShellComponent),
    children: [
      { path: '', loadComponent: () => import('./features/admin/admin-dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent) },
      { path: 'products', loadComponent: () => import('./features/admin/admin-products/admin-products.component').then(m => m.AdminProductsComponent) },
      { path: 'inventory', loadComponent: () => import('./features/admin/admin-inventory/admin-inventory.component').then(m => m.AdminInventoryComponent) },
      { path: 'coupons', loadComponent: () => import('./features/admin/admin-coupons/admin-coupons.component').then(m => m.AdminCouponsComponent) },
      { path: 'quantity-discounts', loadComponent: () => import('./features/admin/admin-quantity-discounts/admin-quantity-discounts.component').then(m => m.AdminQuantityDiscountsComponent) },
      { path: 'gift-cards', loadComponent: () => import('./features/admin/admin-gift-cards/admin-gift-cards.component').then(m => m.AdminGiftCardsComponent) },
      { path: 'marketing', loadComponent: () => import('./features/admin/admin-marketing/admin-marketing.component').then(m => m.AdminMarketingComponent) },
      { path: 'blog', loadComponent: () => import('./features/admin/admin-blog/admin-blog.component').then(m => m.AdminBlogComponent) },
      { path: 'blog/new', loadComponent: () => import('./features/admin/admin-blog-editor/admin-blog-editor.component').then(m => m.AdminBlogEditorComponent) },
      { path: 'blog/:id/edit', loadComponent: () => import('./features/admin/admin-blog-editor/admin-blog-editor.component').then(m => m.AdminBlogEditorComponent) },
      { path: 'orders', loadComponent: () => import('./features/admin/admin-orders/admin-orders.component').then(m => m.AdminOrdersComponent) },
      { path: 'shipments', loadComponent: () => import('./features/admin/admin-shipments/admin-shipments.component').then(m => m.AdminShipmentsComponent) },
      { path: 'users', loadComponent: () => import('./features/admin/admin-users/admin-users.component').then(m => m.AdminUsersComponent) },
      { path: 'users/:id/orders', loadComponent: () => import('./features/admin/admin-user-orders/admin-user-orders.component').then(m => m.AdminUserOrdersComponent) },
      { path: 'returns', loadComponent: () => import('./features/admin/admin-returns/admin-returns.component').then(m => m.AdminReturnsComponent) },
      { path: 'reviews', loadComponent: () => import('./features/admin/admin-reviews/admin-reviews.component').then(m => m.AdminReviewsComponent) },
      { path: 'questions', loadComponent: () => import('./features/admin/admin-questions/admin-questions.component').then(m => m.AdminQuestionsComponent) },
      { path: 'referrals', loadComponent: () => import('./features/admin/admin-referrals/admin-referrals.component').then(m => m.AdminReferralsComponent) },
      { path: 'lookup', loadComponent: () => import('./features/admin/admin-lookup/admin-lookup.component').then(m => m.AdminLookupComponent) },
      { path: 'logs', loadComponent: () => import('./features/admin/admin-logs/admin-logs.component').then(m => m.AdminLogsComponent) },
      { path: 'feature-flags', loadComponent: () => import('./features/admin/admin-feature-flags/admin-feature-flags.component').then(m => m.AdminFeatureFlagsComponent) }
    ]
  },

  { path: '**', loadComponent: () => import('./features/not-found/not-found.component').then(m => m.NotFoundComponent) }
];
