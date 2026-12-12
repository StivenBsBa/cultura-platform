import { redirect } from "next/navigation";

export default async function DashboardPage() {
  redirect("/dashboard/perfil");
}

/*
  const [user, stats, events, places, pendingEvents, pendingPlaces, users, categories, media] =
    await Promise.all([
      userRepository.findPublicById(actor.id),
      userRepository.profileStats(actor.id, create),
      manage ? eventRepository.count({}) : 0,
      manage ? placeRepository.count({}) : 0,
      moderate ? eventRepository.count(pending) : 0,
      moderate ? placeRepository.count(pending) : 0,
      manage ? userRepository.count(undefined, actor.id) : 0,
      manage ? categoryRepository.count() : 0,
      manage ? mediaRepository.count() : 0,
    ]);
  if (!user) redirect("/login");
  return (
    <PageContainer component="main">
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Mi cuenta</p>
          <h1>Resumen</h1>
          <p>Hola, {user.name}. Aquí puedes seguir tus contenidos y acceder a tus secciones.</p>
        </div>
        <div className={styles.headerActions}>
          <Link href="/dashboard/favoritos">Favoritos ({stats.favorites})</Link>
          <Link href="/dashboard/perfil">Editar perfil</Link>
        </div>
      </header>
      <section>
        <div className={styles.sectionHeader}>
          <h2>{create ? "Gestión de contenido" : "Explorar"}</h2>
          <div className={styles.actions}>
            {create ? (
              <>
                <Link href="/dashboard/gestion/eventos/nuevo">
                  <CalendarPlus size={19} aria-hidden />
                  Crear evento
                </Link>
                <Link href="/dashboard/gestion/lugares/nuevo">
                  <MapPinPlus size={19} aria-hidden />
                  Crear lugar
                </Link>
              </>
            ) : (
              <>
                {" "}
                <Link href="/eventos">
                  <Compass size={19} aria-hidden />
                  Explorar eventos
                </Link>
                <Link href="/lugares">
                  <MapPin size={19} aria-hidden />
                  Explorar lugares
                </Link>
              </>
            )}
          </div>
        </div>
        {create && (
          <SummaryCards
            cards={[
              {
                label: manage ? "Eventos" : "Mis eventos",
                value: manage ? events : stats.events,
                href: "/dashboard/gestion/eventos",
                icon: <CalendarDays size={18} />,
              },
              {
                label: manage ? "Lugares" : "Mis lugares",
                value: manage ? places : stats.places,
                href: "/dashboard/gestion/lugares",
                icon: <MapPin size={18} />,
              },
              ...(moderate
                ? [
                    {
                      label: "Pendientes de revisión",
                      value: pendingEvents + pendingPlaces,
                      href: "/dashboard/gestion/moderacion",
                      icon: <ShieldCheck size={18} />,
                    },
                  ]
                : []),
            ]}
          />
        )}
      </section>
      {manage && (
        <section>
          <h2>Administración</h2>
          <SummaryCards
            cards={[
              {
                label: "Usuarios",
                value: users,
                href: "/dashboard/gestion/usuarios",
                icon: <UserCog size={18} />,
              },
              {
                label: "Categorías",
                value: categories,
                href: "/dashboard/gestion/categorias",
                icon: <Tags size={18} />,
              },
              {
                label: "Biblioteca de imágenes",
                value: media,
                href: "/dashboard/gestion/media",
                icon: <ImageIcon size={18} />,
              },
            ]}
          />
        </section>
      )}
      {create && (
        <section className={styles.activity}>
          <h2>Mi actividad</h2>
          <ul>
            {manage && (
              <>
                <li>
                  Eventos creados <strong>{stats.events}</strong>
                </li>
                <li>
                  Lugares creados <strong>{stats.places}</strong>
                </li>
              </>
            )}
            <li>
              Publicaciones visibles <strong>{stats.published}</strong>
            </li>
*/
