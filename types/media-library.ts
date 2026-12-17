export type LibraryQuery = {
  q: string;
  owner: string;
  usage: "" | "used" | "free";
  type: "" | "jpeg" | "png" | "webp";
  from: string;
  to: string;
  missing?: "1";
  sort: "newest" | "oldest" | "largest";
  page: number;
};

export type LibraryItem = {
  id: string;
  ownerId: string;
  url: string;
  alt: string | null;
  mimeType: string | null;
  width: number | null;
  height: number | null;
  size: number | null;
  createdAt: string;
  deletionState: string;
  filename: string;
  owner: { name: string; email: string };
  usage: {
    eventCovers: number;
    placeCovers: number;
    eventContent: number;
    placeContent: number;
    avatars: number;
  };
};
