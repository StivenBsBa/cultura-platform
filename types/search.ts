export type SearchScope =
  | "home"
  | "events"
  | "places"
  | "categories"
  | "admin_events"
  | "admin_places"
  | "admin_users"
  | "admin_media";

export type SearchSuggestionKind =
  | "event"
  | "place"
  | "category"
  | "city"
  | "user"
  | "status"
  | "role"
  | "media"
  | "keyword";

export type SearchSuggestion = {
  id: string;
  label: string;
  subtitle?: string;
  kind: SearchSuggestionKind;
  value: string;
  filterKey?: string;
  filterValue?: string;
  href?: string;
};
