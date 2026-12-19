import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page-shell">
      <h1>Página no encontrada</h1>
      <p>Esta página no existe o ya no está disponible.</p>
      <Link href="/animes">Volver a anime</Link>
    </main>
  );
}
