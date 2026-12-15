// Marks the dashboard on the live site uses to put its own articles in lists.
export const tokenPost = {
  id: '{{cms:slug}}',
  data: { title: '{{cms:title}}', description: '{{cms:description}}', category: '{{cms:category}}' },
  dateText: '{{cms:dateText}}',
};
