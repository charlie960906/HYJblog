---
tags: [會計學, 第7章, 現金, 銀行調節, 範例]
來源: 教科書第7章 Fraud, Internal Control, and Cash，p.7-24~7-26
---

# Cray Gourmet 銀行調節範例

2029/4/30：**銀行對帳單餘額 €15,907.45**（Illustration 7.11）；**帳上現金餘額 €11,709.45**。

## 找出調節項目
**銀行這一邊**
1. 在途存款（＋）：4/30 的存款，銀行 5/1 才收到 → **€2,201.40**
2. 未兌現支票（−）：No. 453 €3,000.00、No. 457 €1,401.30、No. 460 €1,502.70 → **€5,904.00**
   - 輔助提示：對帳單上有 459 和 461 但沒有 460，所以 460 未兌現；完整的對帳單上也不會有 453 和 457，金額從公司的現金支出記錄找。
3. 銀行錯誤：無

**帳上這一邊**
1. 其他存款（＋）：4/9 客戶以電子方式付帳款，公司沒入帳 → **€1,035.00**
2. 其他付款（−）：4/3、4/7 的電子付款公司早已入帳；未入帳的有 4/29 NSF 退票 **€425.60**、4/30 刷卡手續費 **€120.00**、4/30 銀行手續費 **€30.00**
3. 公司錯誤（＋）：第 443 號支票實際開 €1,226、銀行 4/12 正確付款，但帳上記成 €1,262 → **€36.00**

## 銀行調節表（Illustration 7.13）
```
Cray Gourmet  Bank Reconciliation  April 30, 2029

Cash balance per bank statement                    €15,907.45
Add: Deposits in transit                             2,201.40
                                                    18,108.85
Less: Outstanding checks
      No. 453                     €3,000.00
      No. 457                      1,401.30
      No. 460                      1,502.70          5,904.00
Adjusted cash balance per bank                     €12,204.85

Cash balance per books                             €11,709.45
Add: Electronic funds transfer received  €1,035.00
     Error in recording check No. 443       36.00    1,071.00
                                                    12,780.45
Less: NSF check                            425.60
      Debit and credit card fees           120.00
      Bank service charge                   30.00      575.60
Adjusted cash balance per books                    €12,204.85
```

## 調整分錄（帳上這一邊的每一項都要做）
輔助提示：這些是**調整分錄**。前面幾章 Cash 不需要調整，是因為還沒教銀行調節。
```
Apr. 30  Cash                            1,035
             Accounts Receivable                  1,035
(To record receipt of electronic funds transfer)

Apr. 30  Cash                               36
             Accounts Payable                        36
(To correct error in recording check No. 443)
         ← 現金支出日記簿顯示 443 號是付給供應商 Roux Foods 的帳款

Apr. 30  Accounts Receivable               425.60
             Cash                                 425.60
(To record NSF check)   ← NSF 支票變成對存款人的應收帳款

Apr. 30  Bank Charge Expense               150
             Cash                                 150
(To record charges for debit and credit card fees of €120
 and bank service charges of €30)
```
刷卡交易手續費和銀行手續費通常都借記 **Bank Charge Expense**；書上合併成一筆，也可以分開記。

各分錄對會計方程式：EFT：A +1,035、−1,035；錯誤更正：A +36、L +36；NSF：A +425.60、−425.60；手續費：A −150、E −150。

## 過帳後的 Cash 帳戶（Illustration 7.14）
```
                 Cash
Apr.30 Bal. 11,709.45 | Apr.30   425.60
     30      1,035.00 |     30   150.00
     30         36.00 |
Apr.30 Bal. 12,204.85 |
```
調整後分類帳餘額 **€12,204.85**，等於調節表上的調整後帳上餘額。

---

## English

April 30, 2029: **balance per bank statement €15,907.45** (Illustration 7.11); **cash per books €11,709.45**.

## Finding the reconciling items
**Bank side**
1. Deposits in transit (+): the April 30 deposit, received by the bank May 1 → **€2,201.40**
2. Outstanding checks (−): No. 453 €3,000.00, No. 457 €1,401.30, No. 460 €1,502.70 → **€5,904.00**
   - Helpful hint: the statement shows checks 459 and 461 paid but not 460, so 460 is outstanding; a complete statement wouldn't list 453 and 457 either; Cray gets their amounts from its cash payments records.
3. Bank errors: none

**Book side**
1. Other deposits (+): unrecorded electronic receipt from a customer on account, April 9 → **€1,035.00**
2. Other payments (−): electronic payments of April 3 and 7 were already recorded; unrecorded: returned NSF check April 29 **€425.60**, debit/credit card fees April 30 **€120.00**, bank service charges April 30 **€30.00**
3. Company errors (+): check No. 443 was written for €1,226 and correctly paid by the bank April 12 but recorded as €1,262 → **€36.00**

## Bank reconciliation (Illustration 7.13)
(See the schedule above; both sides adjust to **€12,204.85**.)

## Adjusting entries (one for every book-side item)
Helpful hint: these are **adjusting entries**. Earlier chapters treated Cash as needing no adjustment because bank reconciliation hadn't been covered yet.
- EFT collection: Dr Cash 1,035 / Cr Accounts Receivable 1,035 (a payment on account is recorded the same way whether by mail or electronically).
- Book error: check No. 443 was a payment on account to Roux Foods, a supplier → Dr Cash 36 / Cr Accounts Payable 36.
- NSF check: becomes an account receivable → Dr Accounts Receivable 425.60 / Cr Cash 425.60.
- Bank charges: card transaction fees and service charges are normally debited to **Bank Charge Expense**; combined here as Dr Bank Charge Expense 150 / Cr Cash 150 (they could also be journalized separately).

Equation effects: EFT A +1,035, −1,035; error A +36, L +36; NSF A +425.60, −425.60; charges A −150, E −150.

## Cash account after posting (Illustration 7.14)
11,709.45 + 1,035.00 + 36.00 − 425.60 − 150.00 = **€12,204.85**, which agrees with the adjusted balance per books.

---
回到 [[第7章 舞弊、內部控制與現金 MOC]]
