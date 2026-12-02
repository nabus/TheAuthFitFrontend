import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';

interface PolicySection { heading: string; body: string[]; }
interface Policy { title: string; updated: string; sections: PolicySection[]; }

/**
 * One component serves all four static policy pages (Shipping, Returns, Privacy, Terms) -
 * app.routes.ts passes which one via route `data.slug`, and the content lives in the POLICIES
 * map below rather than as four near-identical component files. Plain static content (no API
 * call): these are legal/informational pages, not data the admin edits through the panel.
 */
const POLICIES: Record<string, Policy> = {
  shipping: {
    title: 'Shipping Policy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'Processing time',
        body: [
          'Orders are packed and handed to our courier partner within 1-2 business days of payment being confirmed. You\'ll get an SMS the moment your order is packed, and another once it ships with the courier name and tracking number.'
        ]
      },
      {
        heading: 'Delivery time',
        body: [
          'Most orders arrive within 3-7 business days depending on your location. Metro cities are usually on the faster end of that range; remote pin codes can take a little longer.',
          'You can track your order at any time from My Account > Order history, or directly on the courier\'s site using the tracking number we send you.'
        ]
      },
      {
        heading: 'Shipping charges',
        body: [
          'We offer free shipping on orders above the threshold shown at checkout. Below that, a flat shipping fee is added and shown clearly before you pay - there are no hidden charges.'
        ]
      },
      {
        heading: 'Serviceability',
        body: [
          'We ship across India to every pin code our courier partners service. If your pin code isn\'t serviceable, you\'ll see a message at checkout before you complete payment.'
        ]
      }
    ]
  },
  returns: {
    title: 'Returns & Refunds Policy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'Return window',
        body: [
          'You can request a return within 7 days of delivery for any item that is faulty, wrong, or not as described, or simply doesn\'t work out for you. Items must be unworn, unwashed, with original tags and packaging intact.'
        ]
      },
      {
        heading: 'How to request a return',
        body: [
          'Go to My Account > Request a return, pick the order and item, choose a reason (faulty, wrong item, wrong size, not as described, changed mind, or other), and submit. We\'ll review it and get back to you with pickup or drop-off instructions.'
        ]
      },
      {
        heading: 'Refunds',
        body: [
          'Once we receive and inspect the returned item, refunds are processed to your original payment method, typically within 5-7 working days. If your order was cancelled before shipping, the refund follows the same timeline.',
          'A GST tax invoice for every order is available as a PDF download from Order history, which you may need for any refund or exchange correspondence.'
        ]
      },
      {
        heading: 'Non-returnable items',
        body: [
          'Items marked as final sale, and any item showing signs of wear or missing its original tags, cannot be accepted for return.'
        ]
      }
    ]
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'To process your orders we collect your name, phone number, email (optional), delivery addresses, and order history. Your phone number is also used to send SMS updates about OTP sign-in, order confirmations, shipping, and delivery.'
        ]
      },
      {
        heading: 'How we use it',
        body: [
          'Your information is used solely to fulfil orders, provide customer support, process returns and refunds, and - where you\'ve opted in - send you offers such as our first-order discount. We do not sell your personal information to third parties.'
        ]
      },
      {
        heading: 'Payments',
        body: [
          'Payments are processed securely by Razorpay. We never see or store your full card, UPI, or net-banking credentials - those are handled entirely within Razorpay\'s secure checkout.'
        ]
      },
      {
        heading: 'Refer & Earn bank details',
        body: [
          'If you add a payout bank account under Refer & Earn, we collect the account holder name, account number, and IFSC code so we can pay out your referral commission by bank transfer. Your account number is encrypted before it\'s stored and is only ever decrypted to process a payout - it is never sold, shared with third parties, or used for any purpose other than paying you.',
          'You can update your saved bank details at any time from My Account > Refer & Earn, or request they be removed by contacting support.'
        ]
      },
      {
        heading: 'Your choices',
        body: [
          'You can view and update your saved addresses and profile details any time from My Account, and you can request account deletion by contacting support.'
        ]
      }
    ]
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'Using this site',
        body: [
          'By placing an order with The Auth Fit, you confirm the details you provide (name, phone, address) are accurate and that you\'re authorised to use the payment method selected at checkout.'
        ]
      },
      {
        heading: 'Pricing & availability',
        body: [
          'Prices shown are inclusive of applicable GST unless stated otherwise, and are subject to change without notice. We reserve the right to cancel an order (with a full refund) if an item turns out to be unavailable or mispriced after you\'ve ordered it.'
        ]
      },
      {
        heading: 'Coupons & offers',
        body: [
          'Promotional codes and referral discounts are subject to the specific terms shown at the time they\'re applied (minimum order value, validity window, per-user usage limits) and cannot be combined unless explicitly stated.'
        ]
      },
      {
        heading: 'Contact',
        body: [
          'For any questions about these terms, our shipping, returns, or privacy policy, please reach out through the contact details on our site.'
        ]
      }
    ]
  }
};

@Component({
  selector: 'tfa-policy-page',
  standalone: true,
  imports: [CommonModule],
  template: `
  <div class="container py-5" style="max-width: 760px;">
    @if (policy(); as p) {
      <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">{{ p.title }}</h1>
      <p class="text-muted small mb-4">{{ p.updated }}</p>
      @for (s of p.sections; track s.heading) {
        <h2 class="fs-5 mt-4 mb-2">{{ s.heading }}</h2>
        @for (para of s.body; track para) {
          <p class="mb-2">{{ para }}</p>
        }
      }
    }
  </div>
  `
})
export class PolicyPageComponent {
  private route = inject(ActivatedRoute);
  policy = computed(() => POLICIES[this.route.snapshot.data['slug']] ?? null);
}
