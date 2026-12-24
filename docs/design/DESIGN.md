---
version: alpha
name: FinID
description: Calm, plain-spoken financial identity for gig workers, with a structured lender side.
omitted:
  - motion
colors:
  primary: "#2456C7"
  on-primary: "#FFFFFF"
  primary-tint: "#E8EEFC"
  navy: "#12294F"
  on-navy: "#FFFFFF"
  background: "#F5F7FA"
  surface: "#FFFFFF"
  border: "#D9E0EA"
  text: "#17223B"
  text-muted: "#56627A"
  success: "#1C7A4A"
  success-tint: "#E6F4EC"
  warning: "#8A5300"
  warning-tint: "#FDF1DC"
  danger: "#B3261E"
  danger-tint: "#FBE9E7"
typography:
  display:
    fontFamily: Figtree
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  heading-lg:
    fontFamily: Figtree
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
  heading-md:
    fontFamily: Figtree
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
  number-lg:
    fontFamily: Figtree
    fontSize: 44px
    fontWeight: 700
    lineHeight: 1
    fontFeature: "'tnum' 1"
  number-md:
    fontFamily: Figtree
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: "'tnum' 1"
  body:
    fontFamily: Figtree
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Figtree
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: 8px
  md: 12px
  lg: 20px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  section: 80px
components:
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 48px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 48px
  finid-card:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy}"
    rounded: "{rounded.lg}"
    padding: 24px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: 24px
  helper-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-muted}"
    typography: "{typography.label}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: 48px
  divider:
    backgroundColor: "{colors.border}"
    height: 1px
  nav-active:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
  tag-good:
    backgroundColor: "{colors.success-tint}"
    textColor: "{colors.success}"
    rounded: "{rounded.full}"
  tag-attention:
    backgroundColor: "{colors.warning-tint}"
    textColor: "{colors.warning}"
    rounded: "{rounded.full}"
  tag-problem:
    backgroundColor: "{colors.danger-tint}"
    textColor: "{colors.danger}"
    rounded: "{rounded.full}"
---

# FinID

## Overview

FinID gives gig workers, freelancers and daily earners a financial identity they can show to a lender. Many workers use it on a phone, in a hurry, and are not finance people. It should feel calm, clear and trustworthy, like a well-made ID card rather than a trading app.

There are two sides. The worker side is very simple: a few large facts, short sentences, one obvious next step. The lender side holds more information, arranged in clear groups.

## Colors

- **Navy (#12294F):** reserved for the FinID card, the one bold object in the product.
- **Primary blue (#2456C7):** buttons, links, the selected menu item and chart bars.
- **Background (#F5F7FA) and surface (#FFFFFF):** a light page with white panels.
- **Green, amber, red:** status only. Always pair the color with a word or icon.

## Typography

Figtree everywhere. Its open shapes stay readable at small sizes and it includes the ₹ sign. Use weight and size for hierarchy, sentence case for all text, and equal-width digits for money and scores. Body text is at least 16px and labels at least 14px.

## Layout

Use an 8px rhythm with generous space between groups. Keep text left-aligned and reading width under 70 characters.

- **Worker, phone:** single column, 16px side margins, bottom menu with Home, Income, Insights, My FinID. Alerts bell and profile picture sit in the top bar.
- **Worker, desktop:** slim left sidebar with Home, My FinID, Income, Insights, Alerts, Profile. Content up to 1120px wide.
- **Lender, desktop:** left sidebar with Search, Requests, History. Content up to 1200px wide.
- **Lender, phone:** bottom menu with Search, Requests, History. Tables become stacked rows.

## Elevation & Depth

Flat. Panels are separated by a 1px border. Shadows appear only on menus and dialogs.

## Shapes

The FinID card has 20px corners. Panels, buttons and inputs have 12px corners. Status tags are pills.

## Voice & Content Strategy

Use short, everyday words and respectful sentences. Say what happened, then what to do. Buttons name the action: "Copy FinID", "Allow access". Write money as ₹20,000 and dates as 1 Dec 2026. Say "Not enough information yet" when data is missing; never show it as zero or as a bad result.

## Components

- **FinID card:** navy, looks like a real ID card. Name, large FinID number, Copy and Share.
- **Score scale:** the score as a large number above a thin horizontal line from 300 to 900 with one marker.
- **Income chart:** six simple bars, one per month, each with its value above it.
- **Demo data tag:** a small neutral tag reading "Demo data" beside any chart or money figure.
- **Buttons:** one filled button per screen. Everything else is outlined or a text link. At least 48px tall.

## Do's and Don'ts

- Do give each screen one main thing to look at and one main action.
- Do keep the score, the risk level and the repayment estimate as three separate items.
- Do show a clear focus outline on every control.
- Don't promise a loan, an approval or a score increase.
- Don't use speedometer gauges, gradients, 3D pictures or cartoon characters.
- Don't add menu items or buttons beyond the ones a screen asks for.
