import { Navigate, Route, Routes } from 'react-router-dom';
import RequireAuth, { GuestOnly } from './components/RequireAuth';
import MainLayout from './components/layout/MainLayout';
import useAuthStore from './store/authStore';
import { PAGE_ROLES, STAFF_ROLES, homeFor } from './roles';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ContentList from './pages/content/ContentList';
import PeopleList from './pages/people/PeopleList';
import CollectionsList from './pages/collections/CollectionsList';
import ReviewsList from './pages/reviews/ReviewsList';
import TariffsList from './pages/tariffs/TariffsList';
import SubscriptionsList from './pages/subscriptions/SubscriptionsList';
import PaymentsList from './pages/payments/PaymentsList';
import OffersPage from './pages/billing/OffersPage';
import PromocodesList from './pages/promocodes/PromocodesList';
import CampaignsList from './pages/campaigns/CampaignsList';
import AudiencePage from './pages/marketing/AudiencePage';
import Statistics from './pages/statistics/Statistics';
import AuditList from './pages/audit/AuditList';
import CopiesPage from './pages/admin/CopiesPage';
import UsersAdmin from './pages/admin/UsersAdmin';
import AccessPage from './pages/admin/AccessPage';
import MonitoringPage from './pages/admin/MonitoringPage';
import EncryptionPage from './pages/admin/EncryptionPage';
import ProtectionPage from './pages/admin/ProtectionPage';
import ViewerLayout from './pages/viewer/ViewerLayout';
import Home from './pages/viewer/Home';
import Catalog from './pages/viewer/Catalog';
import CollectionsPage from './pages/viewer/CollectionsPage';
import FavoritesPage from './pages/viewer/FavoritesPage';
import HistoryPage from './pages/viewer/HistoryPage';
import TitlePage from './pages/viewer/TitlePage';
import AccountLayout from './pages/viewer/AccountLayout';
import Profile from './pages/viewer/Profile';
import Subscription from './pages/viewer/Subscription';
import Payments from './pages/viewer/Payments';
import Settings from './pages/viewer/Settings';

function HomeRedirect() {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  if (!token) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(user?.roles)} replace />;
}

function ViewerGate() {
  const user = useAuthStore((state) => state.user);
  if (user?.roles?.includes('marketer')) return <Navigate to="/" replace />;
  return <ViewerLayout />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<RequireAuth roles={STAFF_ROLES} />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route element={<RequireAuth roles={PAGE_ROLES['/users']} />}>
            <Route path="/users" element={<UsersAdmin />} />
            <Route path="/viewers" element={<Navigate to="/users" replace />} />
            <Route path="/staff" element={<Navigate to="/users" replace />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/access']} />}>
            <Route path="/access" element={<AccessPage />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/content']} />}>
            <Route path="/content" element={<ContentList />} />
            <Route path="/people" element={<PeopleList />} />
            <Route path="/reviews" element={<ReviewsList />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/collections']} />}>
            <Route path="/collections" element={<CollectionsList />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/tariffs']} />}>
            <Route path="/tariffs" element={<TariffsList />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/subscriptions" element={<SubscriptionsList />} />
            <Route path="/payments" element={<PaymentsList />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/promocodes']} />}>
            <Route path="/promocodes" element={<PromocodesList />} />
            <Route path="/campaigns" element={<CampaignsList />} />
            <Route path="/audience" element={<AudiencePage />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/statistics']} />}>
            <Route path="/statistics" element={<Statistics />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/audit']} />}>
            <Route path="/audit" element={<AuditList />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/copies']} />}>
            <Route path="/copies" element={<CopiesPage />} />
            <Route path="/archives" element={<Navigate to="/copies" replace />} />
            <Route path="/settings" element={<Navigate to="/copies" replace />} />
          </Route>
          <Route element={<RequireAuth roles={PAGE_ROLES['/monitoring']} />}>
            <Route path="/monitoring" element={<MonitoringPage />} />
            <Route path="/encryption" element={<EncryptionPage />} />
            <Route path="/protection" element={<ProtectionPage />} />
          </Route>
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<ViewerGate />}>
          <Route path="/watch" element={<Home />} />
          <Route path="/watch/movies" element={<Catalog title="Фильмы" typeCode="movie" lead="Полнометражные картины из каталога." />} />
          <Route path="/watch/series" element={<Catalog title="Сериалы" typeCode="series" lead="Сезоны и серии, которые уже опубликованы." />} />
          <Route path="/watch/docs" element={<Catalog title="Документальное" typeCode="documentary" lead="Документальные фильмы из каталога." />} />
          <Route path="/watch/cartoons" element={<Navigate to="/watch/docs" replace />} />
          <Route path="/watch/collections" element={<CollectionsPage />} />
          <Route path="/watch/favorites" element={<FavoritesPage />} />
          <Route path="/watch/history" element={<HistoryPage />} />
          <Route path="/watch/search" element={<Catalog title="Поиск" lead="Найдите фильм, сериал или мультфильм по названию." />} />
          <Route path="/watch/title/:id" element={<TitlePage />} />
          <Route path="/watch/account" element={<AccountLayout />}>
            <Route index element={<Profile />} />
            <Route path="subscription" element={<Subscription />} />
            <Route path="payments" element={<Payments />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
