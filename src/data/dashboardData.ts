export interface RankingItem {
  category: string;
  amount: number;
}

export interface GroupedCostItem extends RankingItem {
  group: string;
}

export const costRankingData: RankingItem[] = [
  { category: 'Loans', amount: 923 },
  { category: 'Food', amount: 812 },
  { category: 'Utility Payments', amount: 746 },
  { category: 'Holidays', amount: 701 },
  { category: 'Hairdresser', amount: 650 },
  { category: 'Restaurants', amount: 623 },
  { category: 'Travel Public Transport', amount: 587 },
  { category: 'Cosmetics & Perfume', amount: 568 },
  { category: 'Furniture & Utensils', amount: 530 },
  { category: 'Snacks On The Way', amount: 504 },
  { category: 'Gym', amount: 462 },
  { category: 'Clothing & Footwear', amount: 433 },
  { category: 'Insurance', amount: 401 },
  { category: 'Unexpected Expenses', amount: 364 },
  { category: 'Cat Food', amount: 308 },
];

export const fixedCostsData: GroupedCostItem[] = [
  { category: 'Loans', amount: 923, group: 'Business' },
  { category: 'Training Courses', amount: 512, group: 'Business' },
  { category: 'Travel Public Transport', amount: 427, group: 'Business' },
  { category: 'Mobile Connection', amount: 147, group: 'Business' },
  { category: 'Food', amount: 674, group: 'Home' },
  { category: 'Utility Payments', amount: 512, group: 'Home' },
  { category: 'Internet & TV', amount: 327, group: 'Home' },
  { category: 'Furniture & Utensils', amount: 157, group: 'Home' },
  { category: 'Cat Food', amount: 142, group: 'Home' },
  { category: 'Clothing & Footwear', amount: 286, group: 'Image' },
  { category: 'Gym', amount: 146, group: 'Image' },
  { category: 'Medications', amount: 121, group: 'Image' },
  { category: 'Hairdresser', amount: 585, group: 'Image' },
  { category: 'Cosmetics & Perfume', amount: 403, group: 'Image' },
  { category: 'Fuel', amount: 266, group: 'Car' },
  { category: 'Spare Parts', amount: 134, group: 'Car' },
  { category: 'Parking', amount: 57, group: 'Car' },
  { category: 'Insurance', amount: 256, group: 'Car' },
];

export const nonFixedCostsData: GroupedCostItem[] = [
  { category: 'Holidays', amount: 662, group: 'Rest' },
  { category: 'Excursions', amount: 149, group: 'Rest' },
  { category: 'Restaurants', amount: 564, group: 'Rest' },
  { category: 'Gotheli', amount: 289, group: 'Rest' },
  { category: 'Bags & Boxes', amount: 136, group: 'Other' },
  { category: 'Snacks On The Way', amount: 390, group: 'Other' },
  { category: 'Alcohol', amount: 211, group: 'Other' },
  { category: 'Hobby', amount: 214, group: 'Other' },
  { category: 'Unexpected Expenses', amount: 177, group: 'Other' },
];

export const ratioCosts = {
  fixed: 71,
  nonFixed: 29,
};

export const monthlyBudgetData = Array.from({ length: 31 }, (_, idx) => {
  const day = idx + 1;
  const fixed = Math.round(200 + Math.sin(day / 3) * 80 + day * 5);
  const nonFixed = Math.round(90 + Math.cos(day / 2) * 60 + day * 3);
  return {
    day,
    fixed,
    nonFixed,
  };
});

export const calendarData = {
  month: 'October',
  year: 2024,
  highlights: [2, 3, 7, 10, 12, 14, 18, 21, 24, 25, 29],
};

export const creditCardData = {
  masked: '1234 ···· ···· 5678',
  balance: 147,
  label: 'Balance',
};
