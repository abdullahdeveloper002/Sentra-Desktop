import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource-variable/red-hat-mono";
import "@/shared/styles/base.css"; // each module brings its own styles too

export const metadata = {
  title: "PC Control Center",
  description: "Monitor and control this laptop, with a local AI assistant.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
