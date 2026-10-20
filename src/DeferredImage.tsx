import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

/** Secondary home-rail art: native lazy loading prefetches up to several
 * screens away. Request these only when the card approaches the viewport. */
export function DeferredImage({ src, srcSet, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const image = useRef<HTMLImageElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!image.current) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(image.current);
    return () => observer.disconnect();
  }, []);
  return <img {...props} ref={image} src={visible ? src : undefined} srcSet={visible ? srcSet : undefined} loading="lazy" decoding="async" />;
}
