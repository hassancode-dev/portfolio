import { useEffect, useState } from "react";
import Lenis from "lenis";
import { Header, Hero } from "./sections/Hero";
import { About } from "./sections/About";
import { Skills } from "./sections/Skills";
import { WorkIndex } from "./sections/WorkIndex";
import { Friday } from "./sections/Friday";
import { Nova } from "./sections/Nova";
import { Drive } from "./sections/Drive";
import { Court } from "./sections/Court";
import { Arena } from "./sections/Arena";
import { Lab } from "./sections/Lab";
import { Services } from "./sections/Services";
import { Testimonials } from "./sections/Testimonials";
import { Collaborate } from "./sections/Collaborate";
import { Contact, Footer } from "./sections/Contact";
import { setStageReduced } from "./three/runtime";
import { useReducedMotion } from "./hooks";

export default function App() {
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setStageReduced(reduced);
    document.documentElement.classList.toggle("reduced", reduced);
    if (reduced) return;
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true, syncTouch: false, anchors: false });
    window.__lenis = lenis;
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      delete window.__lenis;
    };
  }, [reduced]);

  useEffect(() => {
    const bar = document.getElementById("scroll-progress");
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      if (bar) bar.style.transform = `scaleX(${Math.min(1, scrollY / max)})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setReady(true), 1550);
    return () => clearTimeout(id);
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div id="scroll-progress" aria-hidden="true" />
      {!ready && (
        <div className="loader" aria-hidden="true">
          <div className="loader__mark">HASSAN</div>
          <div className="loader__line">
            <span />
          </div>
          <div className="loader__meta">
            <span>Beyond the ordinary</span>
            <span>Building the experience</span>
          </div>
        </div>
      )}
      <Header />
      <main id="main">
        <Hero />
        <About />
        <Skills />
        <WorkIndex />
        <Friday />
        <Nova />
        <Drive />
        <Court />
        <Arena />
        <Lab />
        <Services />
        <Testimonials />
        <Collaborate />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
