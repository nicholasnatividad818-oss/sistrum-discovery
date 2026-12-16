import "./globals.css";
export const metadata = {
  title: "Sistrum • Blind Frequency",
  description:
    "Five independent sounds. A private listening journal. Interactive prototype.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
