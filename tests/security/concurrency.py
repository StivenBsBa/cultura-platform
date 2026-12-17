import base64
import concurrent.futures
import json
import os
import select
import subprocess
import threading
import time
import uuid

import requests

BASE = os.environ.get("SECURITY_TEST_BASE_URL", "http://localhost:3000")
PASSWORD = os.environ["SECURITY_TEST_PASSWORD"]
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWNgaGAAAAEEAIEl6+oTAAAAAElFTkSuQmCC")
CREATED_MEDIA = []
CREATED_OBJECT_KEYS = []

def track(kind, value):
    path = os.environ.get("SECURITY_TEST_ARTIFACT_FILE")
    if path:
        with open(path, "a", encoding="utf-8") as artifact:
            artifact.write(json.dumps({kind: value}) + "\n")

def login(name):
    session = requests.Session()
    token = session.get(BASE + "/api/auth/csrf", timeout=10).json()["csrfToken"]
    session.post(BASE + "/api/auth/callback/credentials", data={
        "email": os.environ.get("SECURITY_" + name.upper() + "_EMAIL", name + "@example.com"),
        "password": os.environ.get("SECURITY_" + name.upper() + "_PASSWORD", PASSWORD),
        "csrfToken": token, "json": "true",
    }, timeout=10)
    assert session.get(BASE + "/api/auth/session", timeout=10).json().get("user")
    return session

def api(session, method, path, payload=None, expected=200):
    response = session.request(method, BASE + "/api/v1/" + path, json=payload, timeout=20)
    assert response.status_code == expected, (method, path, response.status_code, response.text[:160])
    return response.json().get("data") if response.content and expected < 400 and expected != 204 else None

def sql(query):
    process = subprocess.run(
        ["docker", "compose", "exec", "-T", "postgres", "sh", "-c",
         'psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
        input=query + "\n", text=True, capture_output=True, timeout=15,
    )
    assert process.returncode == 0, process.stderr[-250:]
    return process.stdout.strip()

def upload(owner, kind="EVENT"):
    signed = api(owner, "POST", "uploads/presign", {
        "kind": kind, "filename": "concurrent.png",
        "mimeType": "image/png", "size": len(PNG),
    }, 201)
    CREATED_OBJECT_KEYS.append(signed["objectKey"])
    track("objectKey", signed["objectKey"])
    response = requests.put(signed["uploadUrl"], data=PNG,
                            headers={"Content-Type": "image/png","If-None-Match":"*"}, timeout=10)
    assert response.status_code == 200
    media = api(owner, "POST", "uploads/complete", {"objectKey": signed["objectKey"]}, 201)
    CREATED_MEDIA.append(media["id"])
    track("mediaId", media["id"])
    return media

def image_document(media):
    return {"type": "doc", "content": [{"type": "paragraph", "content": [
        {"type": "image", "attrs": {"mediaId": media["id"], "src": media["url"]}}
    ]}]}

EMPTY_DOCUMENT = {"type": "doc", "content": []}

def psql_barrier(media_id):
    process = subprocess.Popen(
        ["docker", "compose", "exec", "-T", "postgres", "sh", "-c",
         'psql -X -qAt -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        text=True, bufsize=1,
    )
    process.stdin.write(
        f"BEGIN; SELECT id FROM \"MediaAsset\" WHERE id='{media_id}' FOR UPDATE; "
        "SELECT 'LOCKED';\n"
    )
    process.stdin.flush()
    marker(process, "LOCKED")
    return process

def marker(process, expected):
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        ready, _, _ = select.select([process.stdout], [], [], 1)
        if ready:
            for _ in range(3):
                if process.stdout.readline().strip() == expected:
                    return
    raise AssertionError("SQL barrier timed out: " + expected)

def wait_until_delete_blocked():
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        count = sql(
            "SELECT count(*) FROM pg_stat_activity "
            "WHERE wait_event_type='Lock' AND query LIKE '%MediaAsset%'"
        )
        if int(count) > 0:
            return
        time.sleep(0.05)
    raise AssertionError("DELETE did not block on MediaAsset row")

def commit_reference(process, statement):
    process.stdin.write(statement + "; COMMIT; SELECT 'COMMITTED';\n")
    process.stdin.flush()
    marker(process, "COMMITTED")
    process.stdin.write("\\q\n")
    process.stdin.flush()
    assert process.wait(timeout=5) == 0

def race_writer_before_delete(admin, owner, media, statement, clear, during_reference=None):
    process = psql_barrier(media["id"])
    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(lambda: admin.delete(
                BASE + "/api/v1/admin/media/" + media["id"], timeout=20
            ).status_code)
            wait_until_delete_blocked()
            commit_reference(process, statement)
            process = None
            assert future.result(timeout=20) == 409
        if during_reference:
            during_reference()
        assert owner.get(BASE + media["url"], timeout=10).status_code == 200
        clear()
        api(admin, "DELETE", "admin/media/" + media["id"], expected=204)
    finally:
        if process is not None:
            process.stdin.write("ROLLBACK;\\q\n")
            process.stdin.flush()
            process.wait(timeout=5)

def concurrent_delete(admin, owner):
    media = upload(owner)
    barrier = threading.Barrier(3)
    def remove():
        barrier.wait(timeout=10)
        return requests.delete(
            BASE + "/api/v1/admin/media/" + media["id"],
            cookies=admin.cookies, timeout=20,
        ).status_code
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.submit(remove), pool.submit(remove)
        barrier.wait(timeout=10)
        statuses = sorted([first.result(timeout=20), second.result(timeout=20)])
    assert 204 in statuses and all(code in (204, 404, 409) for code in statuses), statuses
    assert sql(f"SELECT count(*) FROM \"MediaAsset\" WHERE id='{media['id']}'") == "0"
    assert owner.get(BASE + media["url"], timeout=10).status_code == 404
    return statuses

def run():
    owner, admin, outsider = login("creator"), login("admin"), login("outsider")
    original = api(owner, "GET", "users/me")
    city = os.environ.get("SECURITY_TEST_CITY_ID")
    if not city:
        city = api(owner, "GET", "places?pageSize=1")[0]["cityId"]
    tag = uuid.uuid4().hex[:10]
    place = event = second_event = None
    try:
        place = api(owner, "POST", "places", {
            "status": "PUBLISHED", "name": "Concurrent Place " + tag, "summary": "Temporary concurrency place",
            "address": "Calle prueba 12", "cityId": city, "lat": 4.61, "lng": -74.08,
        }, 201)
        event = api(owner, "POST", "events", {
            "name": "Concurrent Event " + tag, "summary": "Temporary concurrency event",
            "placeId": place["id"], "price": 0,
            "occurrences": [{"startsAt": "2031-01-01T10:00:00Z",
                             "endsAt": "2031-01-01T11:00:00Z",
                             "timezone": "America/Bogota"}],
        }, 201)
        # El propietario puede asociar media propia mediante Tiptap; una cuenta
        # distinta no puede insertar un MediaAsset ajeno.
        rich_media = upload(owner)
        api(owner, "PATCH", "events/" + event["id"], {"content": image_document(rich_media)})
        assert owner.get(BASE + "/api/v1/uploads/object?id=" + rich_media["id"], timeout=10).status_code == 200
        assert requests.get(BASE + "/api/v1/uploads/object?id=" + rich_media["id"],
                            timeout=10).status_code == 404
        assert requests.get(BASE + "/api/v1/events/" + event["id"], timeout=10).status_code == 404
        assert admin.delete(BASE + "/api/v1/admin/media/" + rich_media["id"], timeout=20).status_code == 409
        foreign_media = upload(outsider, "USER")
        library = api(owner, "GET", "admin/media")
        assert all(item["ownerId"] == original["id"] for item in library)
        assert any(item["id"] == rich_media["id"] for item in library)
        api(outsider, "GET", "admin/media", expected=403)
        api(owner, "PATCH", "admin/media/" + foreign_media["id"], {"alt": "Ajeno"}, expected=404)
        api(owner, "DELETE", "admin/media/" + foreign_media["id"], expected=404)
        assert api(owner, "PATCH", "admin/media/" + rich_media["id"], {"alt": tag})["alt"] == tag
        api(owner, "DELETE", "admin/media/" + rich_media["id"], expected=409)
        print("CREATOR_MEDIA_SCOPE_OK")
        assert api(owner, "PATCH", "events/" + event["id"],
                   {"content": image_document(foreign_media)}, expected=422) is None
        assert api(owner, "PATCH", "events/" + event["id"],
                   {"coverMediaId": foreign_media["id"]}, expected=403) is None
        api(owner, "PATCH", "events/" + event["id"], {"content": EMPTY_DOCUMENT})
        api(owner, "DELETE", "admin/media/" + rich_media["id"], expected=204)
        assert owner.get(BASE + "/api/v1/uploads/object?id=" + rich_media["id"], timeout=10).status_code == 404
        print("TIPTAP_REFERENCE_CREATE_EDIT_DELETE_OK")

        # Una sola imagen puede tener varias referencias entre portada y Tiptap,
        # y entre Event y Place. Quitar una referencia no invalida las demás.
        shared = upload(owner)
        doc = image_document(shared)
        api(owner, "PATCH", "events/" + event["id"], {"coverMediaId": shared["id"], "content": doc})
        second_event = api(owner, "POST", "events", {
            "name": "Shared Media Event " + tag, "summary": "Second temporary media reference",
            "placeId": place["id"], "price": 0,
            "occurrences": [{"startsAt": "2031-02-01T10:00:00Z",
                             "endsAt": "2031-02-01T11:00:00Z",
                             "timezone": "America/Bogota"}],
        }, 201)
        api(owner, "PATCH", "places/" + place["id"], {"status": "DRAFT"})
        api(owner, "PATCH", "events/" + second_event["id"],
            {"coverMediaId": shared["id"], "content": doc})
        api(owner, "PATCH", "places/" + place["id"], {"coverMediaId": shared["id"], "content": doc})
        references = next(item["usage"] for item in api(owner,"GET","admin/media?usage=used") if item["id"] == shared["id"])
        assert references == dict(eventCovers=2, placeCovers=1, eventContent=2, placeContent=1, avatars=0), references
        assert len(api(owner,"GET","admin/media/"+shared["id"])["items"]) == 3
        assert len(api(admin,"GET","admin/media/"+shared["id"])["items"]) == 3
        public_url = BASE + "/api/v1/uploads/object?id=" + shared["id"]
        assert requests.get(public_url, timeout=10).status_code == 404
        for publication in (event, second_event):
            api(owner, "PATCH", "events/" + publication["id"], {"status": "PUBLISHED"})
        public = requests.get(public_url, timeout=10)
        assert public.status_code == 200
        validator = {"If-None-Match": public.headers["ETag"]}
        private = owner.get(public_url, headers=validator, timeout=10)
        assert private.status_code == 200 and "no-store" in private.headers["Cache-Control"]
        assert requests.get(public_url + "&preview=1", headers=validator, timeout=10).status_code == 404
        api(owner, "PATCH", "events/" + event["id"], {"status": "ARCHIVED"})
        assert requests.get(public_url, headers=validator, timeout=10).status_code == 304
        api(admin, "PATCH", "events/" + second_event["id"], {"status": "ARCHIVED"})
        assert requests.get(public_url, timeout=10).status_code == 404
        assert requests.get(public_url, headers=validator, timeout=10).status_code == 404
        print("CACHE_REVALIDATION_AFTER_WITHDRAWAL_OK")
        print("SHARED_VISIBILITY_WITHDRAWAL_OK")
        assert admin.delete(BASE + "/api/v1/admin/media/" + shared["id"], timeout=20).status_code == 409
        api(owner, "PATCH", "events/" + event["id"], {"coverMediaId": None, "content": EMPTY_DOCUMENT})
        assert admin.delete(BASE + "/api/v1/admin/media/" + shared["id"], timeout=20).status_code == 409
        api(owner, "PATCH", "events/" + second_event["id"],
            {"coverMediaId": None, "content": EMPTY_DOCUMENT})
        assert admin.delete(BASE + "/api/v1/admin/media/" + shared["id"], timeout=20).status_code == 409
        api(owner, "PATCH", "places/" + place["id"], {"coverMediaId": None, "content": EMPTY_DOCUMENT})
        api(admin, "DELETE", "admin/media/" + shared["id"], expected=204)
        print("MULTIPLE_MEDIA_REFERENCES_OK")

        # La publicación concurrente y el trigger compiten con el claim de
        # eliminación. Tras ganar la escritura, la imagen sigue accesible
        # públicamente y no puede borrarse hasta retirar su referencia.
        for entity, collection in ((event, "events"), (place, "places")):
            media = upload(owner, "EVENT" if collection == "events" else "PLACE")
            content_json = json.dumps(image_document(media), separators=(",", ":")).replace("'", "''")
            if collection == "events":
                statement = (f"UPDATE \"Event\" SET content='{content_json}'::jsonb,status='PUBLISHED' "
                             f"WHERE id='{entity['id']}'; UPDATE \"EventOccurrence\" SET status='PUBLISHED' "
                             f"WHERE \"eventId\"='{entity['id']}';")
                clear = lambda e=entity: api(admin, "PATCH", "events/" + e["id"],
                                             {"content": EMPTY_DOCUMENT, "status": "ARCHIVED"})
            else:
                statement = (f"UPDATE \"Place\" SET content='{content_json}'::jsonb,status='PUBLISHED' "
                             f"WHERE id='{entity['id']}';")
                clear = lambda e=entity: api(admin, "PATCH", "places/" + e["id"],
                                             {"content": EMPTY_DOCUMENT, "status": "ARCHIVED"})
            def check_published(entity=entity, collection=collection, media=media):
                assert requests.get(BASE + "/api/v1/" + collection + "/" + entity["id"],
                                    timeout=10).status_code == 200
                assert requests.get(BASE + "/api/v1/uploads/object?id=" + media["id"],
                                    timeout=10).status_code == 200
            race_writer_before_delete(admin, owner, media, statement, clear, check_published)
            assert requests.get(BASE + "/api/v1/" + collection + "/" + entity["id"], timeout=10).status_code == 404
            # La referencia vuelve a estar limpia tras el race; repetir con la
            # API valida la política de publicación y lectura anónima.
            media = upload(owner, "EVENT" if collection == "events" else "PLACE")
            attach = {"content": image_document(media), "status": "PUBLISHED"}
            api(admin, "PATCH", collection + "/" + entity["id"], attach)
            assert requests.get(BASE + "/api/v1/" + collection + "/" + entity["id"], timeout=10).status_code == 200
            assert requests.get(BASE + "/api/v1/uploads/object?id=" + media["id"], timeout=10).status_code == 200
            assert admin.delete(BASE + "/api/v1/admin/media/" + media["id"], timeout=20).status_code == 409
            api(admin, "PATCH", collection + "/" + entity["id"],
                {"content": EMPTY_DOCUMENT, "status": "ARCHIVED"})
            api(admin, "DELETE", "admin/media/" + media["id"], expected=204)
        print("CONCURRENT_PUBLISH_VISIBILITY_OK")
        for iteration in range(2):
            print("DOUBLE_DELETE", iteration, concurrent_delete(admin, owner))
            media = upload(owner)
            race_writer_before_delete(
                admin, owner, media,
                f"UPDATE \"Event\" SET \"coverMediaId\"='{media['id']}' WHERE id='{event['id']}'",
                lambda: api(owner, "PATCH", "events/" + event["id"], {"coverMediaId": None}),
            )
            print("EVENT_REFERENCE_RACE_OK", iteration)
            media = upload(owner)
            race_writer_before_delete(
                admin, owner, media,
                f"UPDATE \"Place\" SET \"coverMediaId\"='{media['id']}' WHERE id='{place['id']}'",
                lambda: api(owner, "PATCH", "places/" + place["id"], {"coverMediaId": None}),
            )
            print("PLACE_REFERENCE_RACE_OK", iteration)
            media = upload(owner, "USER")
            race_writer_before_delete(
                admin, owner, media,
                f"UPDATE \"User\" SET image='{media['url']}' WHERE id='{original['id']}'",
                lambda: api(owner, "PATCH", "users/me", {"image": original["image"]}),
            )
            print("AVATAR_REFERENCE_RACE_OK", iteration)
        first, second = upload(owner, "USER"), upload(owner, "USER")
        barrier = threading.Barrier(3)
        def assign(media):
            barrier.wait(timeout=10)
            return requests.patch(
                BASE + "/api/v1/users/me", cookies=owner.cookies,
                json={"image": media["url"]}, timeout=20,
            ).status_code
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            f1, f2 = pool.submit(assign, first), pool.submit(assign, second)
            barrier.wait(timeout=10)
            assert f1.result(timeout=20) == f2.result(timeout=20) == 200
        current = api(owner, "GET", "users/me")["image"]
        assert current in (first["url"], second["url"])
        in_use = first if current == first["url"] else second
        assert api(admin,"GET","admin/media/"+in_use["id"])["items"][0]["kind"]=="Avatar"
        assert admin.delete(BASE + "/api/v1/admin/media/" + in_use["id"]).status_code == 409
        api(owner, "PATCH", "users/me", {"image": original["image"]})
        api(admin, "DELETE", "admin/media/" + first["id"], expected=204)
        api(admin, "DELETE", "admin/media/" + second["id"], expected=204)
        print("CONCURRENT_AVATAR_REPLACEMENT_OK")

        # Un claim abandonado puede recuperarse de forma idempotente tras el
        # periodo de gracia; el objeto existe y el segundo DELETE completa el flujo.
        retry_media = upload(owner)
        sql(f"UPDATE \"MediaAsset\" SET \"deletionState\"='DELETING', "
            f"\"deletionStartedAt\"=now() - interval '61 seconds' WHERE id='{retry_media['id']}'")
        api(admin, "DELETE", "admin/media/" + retry_media["id"], expected=204)
        assert owner.get(BASE + "/api/v1/uploads/object?id=" + retry_media["id"], timeout=10).status_code == 404
        print("STALE_DELETION_RETRY_RECOVERY_OK")
    finally:
        if api(owner, "GET", "users/me")["image"] != original["image"]:
            api(owner, "PATCH", "users/me", {"image": original["image"]})
        # Con el runner, conservar las entidades hasta que su transacción pueda
        # identificar también los cambios hechos por ADMIN sobre estas fixtures.
        runner = bool(os.environ.get("SECURITY_TEST_ARTIFACT_FILE"))
        if event and not runner:
            api(owner, "DELETE", "events/" + event["id"], expected=204)
        if second_event and not runner:
            api(owner, "DELETE", "events/" + second_event["id"], expected=204)
        if place and not runner:
            api(owner, "DELETE", "places/" + place["id"], expected=204)
        for media_id in CREATED_MEDIA:
            response = admin.delete(BASE + "/api/v1/admin/media/" + media_id, timeout=20)
            assert response.status_code in (204, 404), (media_id, response.status_code)

if __name__ == "__main__":
    run()
