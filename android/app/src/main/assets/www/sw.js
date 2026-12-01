/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-63ab604a'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "3f179fb361f82b22ca74789109626055"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4637d985885050355a8a0d1c2e00bc4b"
  }, {
    "url": "pwa-192x192.png",
    "revision": "494ef164755396a3fba21783a77fa87d"
  }, {
    "url": "index.html",
    "revision": "1f851bc6d18ab6913c9c761406dffcb4"
  }, {
    "url": "icon.svg",
    "revision": "1b35952b877c29aff031be6ee976849c"
  }, {
    "url": "auth-relay.html",
    "revision": "b414fb959d78cada07b37b660eeac626"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "38723f741a10166238bafba30b6b9cc6"
  }, {
    "url": "assets/vendor-react-CtksVC5Q.js",
    "revision": null
  }, {
    "url": "assets/vendor-pdf-DH0l6cWr.js",
    "revision": null
  }, {
    "url": "assets/vendor-icons-D2oqpW-C.js",
    "revision": null
  }, {
    "url": "assets/vendor-firebase-Dsm1qIdA.js",
    "revision": null
  }, {
    "url": "assets/sharedHisabService-Dy5PfkPz.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-hkqqN4Xu.js",
    "revision": null
  }, {
    "url": "assets/pasalStorage-CX9ZXwHR.js",
    "revision": null
  }, {
    "url": "assets/pasalFirestoreSync-Cbvk4z5a.js",
    "revision": null
  }, {
    "url": "assets/milkManagementStorage-CRcen9bZ.js",
    "revision": null
  }, {
    "url": "assets/index.es-my4EjtPh.js",
    "revision": null
  }, {
    "url": "assets/index-TR0WkNFG.css",
    "revision": null
  }, {
    "url": "assets/index-Dd2wGyJm.js",
    "revision": null
  }, {
    "url": "assets/db-D3A1_Tqc.js",
    "revision": null
  }, {
    "url": "assets/config-OP7pXIG4.js",
    "revision": null
  }, {
    "url": "assets/androidBridge-Co2-u5bi.js",
    "revision": null
  }, {
    "url": "assets/_apk-empty-admin-panel-DDkNSNsE.js",
    "revision": null
  }, {
    "url": "assets/UserProfileModal-COzb5Gsd.js",
    "revision": null
  }, {
    "url": "assets/UninstallProtectionBanner-DLNXRAxz.js",
    "revision": null
  }, {
    "url": "assets/UdharKhataView-Clu4wuFG.js",
    "revision": null
  }, {
    "url": "assets/ToolsView-BVXqUCdk.js",
    "revision": null
  }, {
    "url": "assets/SyncStatusModal-2i9mTztQ.js",
    "revision": null
  }, {
    "url": "assets/StartupAnimationModal-DKkwex_D.js",
    "revision": null
  }, {
    "url": "assets/SharedHisabView-Qa6NesQH.js",
    "revision": null
  }, {
    "url": "assets/ShareHisabModal-BC4KWBV5.js",
    "revision": null
  }, {
    "url": "assets/SettingsView-CsSHnSSO.js",
    "revision": null
  }, {
    "url": "assets/SessionManagementModal-CKmBNPsq.js",
    "revision": null
  }, {
    "url": "assets/RemindersModal-JkVHRL5l.js",
    "revision": null
  }, {
    "url": "assets/RecycleBinView-CfSXKemC.js",
    "revision": null
  }, {
    "url": "assets/ReceiptModal-ooDguFSi.js",
    "revision": null
  }, {
    "url": "assets/RamNaamJaapCounter-DvLY3JcC.js",
    "revision": null
  }, {
    "url": "assets/PrivacyPolicyModal-Ch_2oaxW.js",
    "revision": null
  }, {
    "url": "assets/PriceWeightCalculator-BPG7zi32.js",
    "revision": null
  }, {
    "url": "assets/PremiumModal-z54noIBv.js",
    "revision": null
  }, {
    "url": "assets/PasalMainView-D1djtsvc.js",
    "revision": null
  }, {
    "url": "assets/NotebookView-C7w0EJvA.js",
    "revision": null
  }, {
    "url": "assets/NeuKeypad-Bkq0CNFQ.js",
    "revision": null
  }, {
    "url": "assets/NepaliBSDatePicker-BqWmElWi.js",
    "revision": null
  }, {
    "url": "assets/NavigationDrawer-BoFc2OaE.js",
    "revision": null
  }, {
    "url": "assets/KhetJotaiCalculator-DqF44D2p.js",
    "revision": null
  }, {
    "url": "assets/HistoryView-C7RK7r0B.js",
    "revision": null
  }, {
    "url": "assets/GoldSilverCalculator-Pk9s5z5E.js",
    "revision": null
  }, {
    "url": "assets/GeneralCalculator-B1v1umII.js",
    "revision": null
  }, {
    "url": "assets/DoodhCalculator-D02NSUiu.js",
    "revision": null
  }, {
    "url": "assets/ConfirmDialog-2mweDG7M.js",
    "revision": null
  }, {
    "url": "assets/ByajCalculator-iKM9o-K9.js",
    "revision": null
  }, {
    "url": "assets/BankInvestmentMainView-Dd7Fl3Mx.js",
    "revision": null
  }, {
    "url": "assets/ApkInstallModal-BcsOCnJb.js",
    "revision": null
  }, {
    "url": "assets/aistudio/screenshot_1_22bc73fb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/IMG_20261113_104800_d465bc78.png",
    "revision": null
  }, {
    "url": "assets/aistudio/IMG_20261111_061915_1e0f7312.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "38723f741a10166238bafba30b6b9cc6"
  }, {
    "url": "pwa-192x192.png",
    "revision": "494ef164755396a3fba21783a77fa87d"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4637d985885050355a8a0d1c2e00bc4b"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "3f179fb361f82b22ca74789109626055"
  }, {
    "url": "assets/aistudio/IMG_20261113_104800_d465bc78.png",
    "revision": "5480537fb9e47e4349817bd5bb05e0e9"
  }, {
    "url": "manifest.webmanifest",
    "revision": "b5174a23df94295815faa27f59ffff94"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/__/]
  }));
  workbox.registerRoute(({
    url
  }) => url.pathname.startsWith("/api/") || url.hostname.includes("googleapis.com") || url.hostname.includes("firebaseio.com") || url.hostname.includes("identitytoolkit"), new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(({
    request
  }) => request.destination === "image" || request.destination === "font", new workbox.CacheFirst({
    "cacheName": "ghaule-static-assets-v1",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 120,
      maxAgeSeconds: 7776000
    })]
  }), 'GET');

}));
