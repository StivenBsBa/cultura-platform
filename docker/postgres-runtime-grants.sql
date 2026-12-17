REVOKE ALL ON ALL TABLES IN SCHEMA public FROM cultura_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON "User","Event","Place","Category","MediaAsset","EventOccurrence","PlaceGalleryMedia" TO cultura_runtime;
GRANT SELECT,INSERT,DELETE ON "EventCategory","PlaceCategory" TO cultura_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON "EventFavorite","PlaceFavorite" TO cultura_runtime;
GRANT SELECT,INSERT ON "Country","Region","City" TO cultura_runtime;
GRANT INSERT ON "AuditLog" TO cultura_runtime;
