# Chrome Web Store submission notes

Use these notes when completing the Chrome Web Store listing and Privacy practices tabs.

## Single purpose

Gem Tool helps GemCommerce team members copy the current Shopify shop context from Shopify Admin or an embedded app, including shop domain, shop ID, and the latest authorization header observed for GemCommerce API requests in the active tab.

## Detailed description

Gem Tool is a small productivity extension for GemCommerce internal workflows. When a user opens Shopify Admin or an embedded Shopify app, the popup detects the current shop domain and shop ID, then provides quick copy commands such as `/shop_id`, `/shop_domain`, and `/authorization_token`.

The extension reads the active tab only when the popup is opened. It also observes request headers sent to GemCommerce API domains so it can copy the current shop ID and authorization header used by the app. Values are cached locally in the extension service worker by tab and are not sent to any third-party service.

## Permission justifications

### activeTab

Required to read the currently active Shopify Admin or embedded app page only after the user opens the extension popup. The extension uses this temporary access to detect the current shop domain and shop ID from the active tab.

### scripting

Required to run a small script in the active tab when the popup opens. The script reads page metadata, URL parameters, and visible page context to identify the current Shopify shop.

### webRequest

Required to observe outgoing request headers for GemCommerce API calls from the current tab. The extension uses this to capture `x-gemx-shop-id` and `authorization` headers so the user can copy them from the popup.

### storage

Required to keep the latest observed header context in Chrome session storage. Manifest V3 service workers can stop while idle, so in-memory values alone are not reliable between the API request and the user opening the popup.

### Host permissions

Required only for GemPages dashboard and GemCommerce API domains:

- `https://dashboard-app-dev.gempages.xyz/*`
- `https://dashboard-app.gempages.xyz/*`
- `https://api-dev.gemcommerce.xyz/*`
- `https://api.gemcommerce.xyz/*`

These host permissions allow the extension to inspect request headers sent from GemPages dashboard origins to GemCommerce APIs. Chrome requires access to both the request URL and the request initiator for `webRequest` interception. The extension does not modify requests or responses.

### Remote code use

The extension does not use remote code. All JavaScript, HTML, CSS, and image assets are packaged with the extension. The extension does not download or execute external scripts.

## Data usage certification

The extension processes Shopify shop context and GemCommerce API request headers locally in Chrome. It does not sell data, transfer data to third parties, or use data for advertising, credit, or unrelated purposes.

## Listing checklist

- Upload at least one screenshot or video of the popup.
- Upload the Chrome Web Store listing icon on the store listing page. The package already includes manifest icons under `icons/`, but the store listing icon is uploaded separately.
- Add a detailed description with at least 25 characters. The text above can be used.
- Add the single purpose text on the Privacy practices tab.
- Fill in all permission justifications on the Privacy practices tab.
- Certify Developer Program Policies data usage on the Privacy practices tab.
- Add and verify the publisher contact email on the Chrome Web Store developer Settings page.
