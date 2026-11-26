---
title: HTML5 WEB APP程式設計第九周心得
date: "2026-11-26"
description: "使用 Google 試算表與 Mapbox GL JS 製作可切換列表及地圖的店家瀏覽網站。"
tags: ["課程心得"]
marp: true
category: HTML5課程心得
image: /images/html.webp
published: true
showInHomePage: false
---

## 作業：建立可以切換列表與地圖的店家瀏覽網站

網站：[城市店鋪指南](https://htmlshopmap.netlify.app/)  


## Google 試算表資料與 JavaScript

[Google 試算表](https://docs.google.com/spreadsheets/d/1qxdnNbvvwxvXXFbQkqQdYOSVz7wU6OT0paWldyXRyY8/edit?usp=sharing)

JavaScript 使用 `fetch()` 讀取試算表，再把每一列整理成一致的店家物件。整理資料時先檢查欄位和座標，避免缺少店名或座標格式錯誤的資料被拿來產生地圖標記。試算表也必須設定為可供網站讀取的公開檢視權限。

```JavaScript
const store = {
  id: 'S001',
  name: '店家名稱',
  description: '店家介紹',
  address: '店家地址',
  imageUrl: 'https://example.com/store.jpg',
  latitude: 25.033,
  longitude: 121.5654
};
```

參考連結：  
[Google Visualization API - Query Language](https://developers.google.com/chart/interactive/docs/querylanguage)  
[MDN - Fetch API](https://developer.mozilla.org/zh-TW/docs/Web/API/Fetch_API)

## 列表模式：動態產生店家卡片

列表模式不是在 HTML 中預先寫好每一家店的卡片
由 JavaScript 根據整理後的店家資料建立卡片。
卡片可以呈現照片、店名、介紹、地址，並提供查看地圖位置等操作。
新增或修改試算表資料後，重新讀取就能更新畫面，不必逐張修改 HTML。

搜尋功能也使用同一份店家資料，依照店名、介紹、地址或編號篩選結果，再同步更新列表和地圖上的店家。

## 地圖模式：GeoJSON 與 Mapbox

Mapbox GL JS 使用 GeoJSON 取得地理資料。
GeoJSON 的 `FeatureCollection` 包含多個 `Feature`；每家店是一個 `Point`，並將店家資訊放在 `properties` 中。
座標順序是**經度在前、緯度在後**：

```JavaScript
function storesToGeoJson(stores) {
  return {
    type: 'FeatureCollection',
    features: stores.map((store) => ({
      type: 'Feature',
      id: store.id,
      geometry: {
        type: 'Point',
        coordinates: [store.longitude, store.latitude]
      },
      properties: {
        name: store.name,
        description: store.description,
        address: store.address
      }
    }))
  };
}
```

將 GeoJSON 加入 Mapbox 的資料來源後，就能在地圖上呈現所有店家的位置。
點擊標記時，可以從該點的 `properties` 取得店名、介紹和地址，並顯示資訊彈出視窗。
Mapbox 的導覽控制項則提供縮放及旋轉等操作，地圖本身也可以拖曳移動。

參考連結：  
[Mapbox GL JS - Getting started](https://docs.mapbox.com/mapbox-gl-js/guides/)  
[Mapbox GL JS - Sources](https://docs.mapbox.com/mapbox-gl-js/style-spec/sources/)  
[GeoJSON 格式規範（RFC 7946）](https://www.rfc-editor.org/rfc/rfc7946)

## 切換列表與地圖

切換按鈕只負責顯示所選的區塊，不會再次呼叫 Google 試算表。
地圖與列表共用同一份 `allStores` 店家資料；搜尋後的 `filteredStores` 也會同時用來更新卡片和 GeoJSON，
兩種模式顯示的內容一致。

```JavaScript
function switchView(mode) {
  state.viewMode = mode;

  if (mode === 'list') {
    listViewPanel.classList.remove('hidden');
    mapViewPanel.classList.add('hidden');
  } else {
    listViewPanel.classList.add('hidden');
    mapViewPanel.classList.remove('hidden');
    initOrSyncMap();
  }
}
```
