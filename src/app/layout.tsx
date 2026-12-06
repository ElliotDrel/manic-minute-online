import type { Metadata, Viewport } from "next";
import { Archivo_Black, Space_Mono } from "next/font/google";
import { APP_NAME, SITE_DESCRIPTION, SITE_URL } from "@/config";
import "@/styles/themes.css";
import "@/styles/base.css";

const archivoBlack = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--ff-archivo-black" });
const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--ff-space-mono" });

const TITLE = `${APP_NAME}: free talk-for-a-minute party game`;

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: TITLE,
	description: SITE_DESCRIPTION,
	alternates: { canonical: "/" },
	openGraph: { type: "website", url: "/", siteName: APP_NAME, title: TITLE, description: SITE_DESCRIPTION },
	twitter: { card: "summary_large_image" },
	appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
	themeColor: "#ffe600",
	viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html lang="en" className={`${archivoBlack.variable} ${spaceMono.variable}`}>
			<body>{children}</body>
		</html>
	);
}
