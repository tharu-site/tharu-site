
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Reviews from "@/components/Reviews";
import Story from "@/components/Story";
import Newsletter from "@/components/Newsletter";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <main className="bg-[#0d0d0d] text-white overflow-hidden">

      <Navbar />

      <Hero />

      {/* CUSTOMER REVIEWS */}
      <Reviews />

      {/* BRAND STORY */}
      <Story />

      {/* NEWSLETTER */}
      <Newsletter />

      <Footer />

    </main>
  );
}
