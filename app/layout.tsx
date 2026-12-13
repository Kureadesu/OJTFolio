import "@fontsource-variable/inter/index.css";
import "./style.css";
export const metadata = {
  title: "OJTfolio | Student workspace",
  description:
    "Organize your training reports, scanned documents, and OJT portfolio.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
