// Community post detail route.
// Posts share the same reader surface as news articles; the reader detects the
// `/posts/` segment and switches its data source to the post endpoints.
export { default } from '../news/[id]';
