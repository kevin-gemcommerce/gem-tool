# Gem Tool - Shopify Shop Context Extension

Chrome extension dung de copy nhanh `shop_id`, `domain`, va authorization token cua shop hien tai khi dang mo Shopify Admin hoac embedded app.

## Cai dat local

1. Mo `chrome://extensions`.
2. Bat `Developer mode`.
3. Chon `Load unpacked`.
4. Chon thu muc nay: `tmp/gem-tool`.

## Cach hoat dong

Extension co the tu detect context tu:

- URL Shopify Admin dang co dang `https://admin.shopify.com/store/{shop-handle}`.
- URL app embedded co query `?shop={shop}.myshopify.com`.
- Domain `{shop}.myshopify.com`.
- Request header `x-gemx-shop-id` gui toi GemCommerce API.
- Request header `authorization` gui toi GemCommerce API.

`shop_id` va token khong phai luc nao cung co san tren DOM. Extension observe request headers trong tab hien tai va lay gia tri moi nhat tu API requests.
Chrome yeu cau extension co host permission cho ca API URL va origin tao request, nen manifest khai bao them dashboard app origins de bat duoc request tu embedded app iframe.
Header context duoc luu bang `chrome.storage.session` vi Manifest V3 service worker co the bi tat khi idle, lam mat cache RAM neu chi dung `Map`.

## API header de lay shop ID

Khi dashboard goi API, request can co header:

```text
x-gemx-shop-id: 591048233099199050
authorization: Token ...
```

Reload tab dashboard neu extension chua bat duoc header. Service worker chi co the luu request headers phat sinh sau khi extension duoc load.

## Fallback khong can server

Neu app page cua ban render cac gia tri sau, extension co the doc truc tiep:

```html
<meta name="shopify-shop-domain" content="example.myshopify.com">
<div data-shop-id="123456789" data-shop-domain="example.myshopify.com"></div>
```

Hoac neu HTML/JS co chuoi `gid://shopify/Shop/123456789`, extension se parse ID tu chuoi do.
