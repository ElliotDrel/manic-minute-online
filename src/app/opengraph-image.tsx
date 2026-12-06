import { ImageResponse } from "next/og";
import { APP_NAME, APP_TAGLINE } from "@/config";

export const alt = `${APP_NAME}: ${APP_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link preview image, built once at deploy with the app's display font. */
async function archivoBlack(text: string) {
	"use cache";
	const css = await (
		await fetch(`https://fonts.googleapis.com/css2?family=Archivo+Black&text=${encodeURIComponent(text)}`)
	).text();
	const url = css.match(/src: url\((.+?)\) format/)?.[1];
	if (!url) throw new Error("Archivo Black font URL not found");
	return (await fetch(url)).arrayBuffer();
}

export default async function OpengraphImage() {
	const text = `60${APP_NAME.toUpperCase()}${APP_TAGLINE}`;
	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				gap: 36,
				background: "#ffe600",
				fontFamily: "Archivo Black",
				color: "#000",
			}}
		>
			<div
				style={{
					width: 190,
					height: 190,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					background: "#ff5c00",
					border: "10px solid #000",
					borderRadius: "95px 95px 95px 24px",
					boxShadow: "12px 12px 0 #000",
					transform: "rotate(-8deg)",
					fontSize: 88,
				}}
			>
				60
			</div>
			<div style={{ fontSize: 120, lineHeight: 1 }}>{APP_NAME.toUpperCase()}</div>
			<div style={{ fontSize: 32, padding: "0 60px", textAlign: "center" }}>{APP_TAGLINE}</div>
		</div>,
		{ ...size, fonts: [{ name: "Archivo Black", data: await archivoBlack(text), weight: 400 }] },
	);
}
