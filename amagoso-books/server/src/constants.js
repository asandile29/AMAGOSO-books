export const CATEGORIES = [
  'Literature',
  'Economics & Business',
  'Biography',
  "Children's Books",
  'Life Skills',
  'History & Heritage',
  'Educational Resources',
];

export const LANGUAGES = [
  'isiZulu',
  'isiXhosa',
  'Sesotho',
  'Afrikaans',
  'English',
  'Setswana',
  'isiNdebele',
];

export const SORT_OPTIONS = {
  newest: 'b.created_at DESC, b.id DESC',
  oldest: 'b.created_at ASC, b.id ASC',
  title_asc: 'b.title COLLATE NOCASE ASC',
  title_desc: 'b.title COLLATE NOCASE DESC',
  rating: 'avg_rating DESC, review_count DESC, b.title ASC',
  popular: 'review_count DESC, avg_rating DESC, b.title ASC',
};
