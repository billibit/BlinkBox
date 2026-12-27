import type { GiftItem, User } from "./types";

export function tags(value = "") {
  return [...new Set(value.split(",").map(tag => tag.trim().toLowerCase()).filter(Boolean))];
}

export function allowsGift(user: User, item: GiftItem) {
  if (user.maxGiftCents && item.priceCents > user.maxGiftCents) return false;
  if (user.giftFormat && user.giftFormat !== "either" && item.type !== user.giftFormat) return false;
  return !tags(user.blockedCategories).includes(item.category.trim().toLowerCase());
}

export function giftScore(user: User, item: GiftItem) {
  const category = tags(user.favoriteCategories).includes(item.category.trim().toLowerCase());
  const style = item.personalityTags.some(tag => tag.toLowerCase() === (user.personality ?? "cozy"));
  const note = (user.aboutYourself ?? "").toLowerCase();
  const matches = [item.name, item.category, ...item.moodTags]
    .flatMap(tag => tag.toLowerCase().split(/[^a-z0-9]+/))
    .some(word => word.length >= 3 && note.includes(word));
  return (category ? 4 : 0) + (style ? 2 : 0) + Number(matches);
}
