import Sidebar from "../components/sidebar/Sidebar";
import AdsDashboard from "../pradhanAds/App";
import "../pradhanAds/styles.css";

export default function PradhanAds() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
        <main className="min-w-0">
          <div className="pradhan-ads-app">
            <AdsDashboard />
          </div>
        </main>
      </div>
    </div>
  );
}
