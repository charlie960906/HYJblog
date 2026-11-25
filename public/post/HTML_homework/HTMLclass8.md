---
title: HTML5 WEB APP程式設計第八周心得
date: "2026-11-20"
description: "保留商品平台並整合新文易數新聞卡片，使用 cursor 載入更多新聞。"
tags: ["課程心得"]
marp: true
category: HTML5課程心得
image: /images/html.webp
published: true
showInHomePage: false
---

## 作業：整合最新消息與相關新聞

網站：[精選商品資訊平台](https://onlineshopwithapi.netlify.app/)

保留原本的商品搜尋與商品卡片，並在首頁加入相關新聞卡片，以及最新消息公告列表和編輯表單。  

## 新文易數 API 與新聞卡片

相關新聞由新文易數 API 提供。  
使用 `fetch()` 呼叫文章端點，並取得標題、媒體名稱、發布時間、縮圖和原文網址等欄位。

```JavaScript
var NEWS_API_URL =
  "https://tag.observe.tw/api/v1/articles?hours=72&limit=9";

fetch(NEWS_API_URL)
  .then(function(response) {
    if (!response.ok) throw new Error("新聞資料載入失敗");
    return response.json();
  })
  .then(function(data) {
    renderRelatedNews(data.articles);
  });
```

每篇新聞使用 DaisyUI 的 `card` 樣式呈現，內容包含縮圖、標題、媒體、日期和前往原文的連結。  
部分 API 資料可能沒有圖片，用預設縮圖補上，避免卡片圖片區域空白。  

第一次載入會顯示 9 則新聞。API 回應的 `nextCursor` 可以用來查詢下一頁；按下「更多新聞」後，程式把 cursor 加入請求網址，再把下一批 9 則接在目前的卡片後面。

```JavaScript
fetch(NEWS_API_URL + "&cursor=" + encodeURIComponent(nextNewsCursor))
  .then(function(response) {
    if (!response.ok) throw new Error("新聞 API 回應錯誤");
    return response.json();
  })
  .then(function(data) {
    renderRelatedNews(data.articles, true);
    nextNewsCursor = data.nextCursor || null;
  });
```

參考連結：  
[新文易數 API 文件](https://tag.observe.tw/api/)  
[新文易數文章查詢 API](https://tag.observe.tw/api/v1/articles?hours=72&limit=9)  
[MDN - Fetch API](https://developer.mozilla.org/zh-TW/docs/Web/API/Fetch_API)  
[DaisyUI - Card](https://daisyui.com/components/card/)