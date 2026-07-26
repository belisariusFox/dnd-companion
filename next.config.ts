import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Il badge di sviluppo si piazza sopra la barra di salvataggio fissa in basso,
  // che su mobile è proprio dove sta il bottone Salva.
  devIndicators: false,
};

export default nextConfig;
