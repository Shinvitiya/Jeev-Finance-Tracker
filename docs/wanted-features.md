# Wanted features

Features to add to Jeev. A ticked one is built.

## Receipts

- [ ] **Receipt photos.** Attach a photo of the receipt to a transaction, for warranties and returns.
- [ ] **Scan a receipt to log it.** Take a photo of a receipt and Jeev fills in a new transaction from it.

To decide:

- Where photos are kept: only on the phone, or synced so they are on every device and in the backup.
- What reads the receipt. Gemini could, using the key already saved in Settings, but the photo would be sent to Google.
- What to do when the bank SMS for the same purchase also arrives, so it isn't logged twice.

## Split a bill with people

- [x] **Split a transaction.** Divide a bill between any number of people. What each person owes goes straight into **To receive**.

How it works:

- Set the number of people and each person's name. This is there whether or not the bill is divided equally.
- A **Divide equally** switch, on by default.
  - **On:** Jeev works out each person's share.
  - **Off:** you also enter how much each person owes.
- Each person gets their own entry in **To receive**, so they can pay back separately or in parts.

Not wanted: splitting one transaction across categories, such as groceries and household.

Decided:

- You add only the other people and are counted automatically. Rs 3,000 with two friends is Rs 1,000 each.
- You take the leftover cents when a bill doesn't divide evenly.
- Spending and budgets count only your share. The account still pays the full bill.
- Editing the transaction updates the **To receive** entries. Deleting it removes them, except for anyone who has already paid something.
