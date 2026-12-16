import "./globals.css";
export const metadata = {
  title: "Sistrum • Blind Frequency",
  description:
    "Five independent sounds. Sign in to start your listening session.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
