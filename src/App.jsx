import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabaseClient";
import AuthScreen from "./components/AuthScreen.jsx";
import CustomerScreen from "./components/CustomerScreen.jsx";
import CourierScreen from "./components/CourierScreen.jsx";
import ResetPasswordScreen from "./components/ResetPasswordScreen.jsx";

// بيتأكد لو الرابط اللي فتح بيه اليوزر التطبيق ده رابط "استرجاع كلمة السر"
// (Supabase بيحط type=recovery في الـ hash أو الـ query حسب نوع الرابط).
// بنحسبها من قيمة location مباشرة (مش state) عشان نعرف نقرر عليها فوراً
// من أول render، من غير ما نستنى أي async call.
const isPasswordRecoveryLink = () => {
  const hash = window.location.hash || "";
  const search = window.location.search || "";
  return hash.includes("type=recovery") || search.includes("type=recovery");
};

export default function App() {
  // لو الرابط رابط استرجاع باسورد، نبدأ على طول بشاشة reset_password
  // بدل ما نستنى أي طلب شبكة — ده اللي بيمنع "الفلاشة" اللي كانت بتحصل
  // لما getSession() و onAuthStateChange يتسابقوا مع بعض على نفس الشاشة.
  // screen: 'loading' | 'auth' | 'customer' | 'courier' | 'reset_password'
  const [screen, setScreen] = useState(() =>
    isPasswordRecoveryLink() ? "reset_password" : "loading"
  );
  const [profile, setProfile] = useState(null);

  // فلاج ثابت لطول عمر الكومبوننت: لو اتفعّل، معناه إننا جوه فلو استرجاع
  // كلمة السر، وأي منطق توجيه تاني (سواء من getSession الأولي أو من
  // onAuthStateChange) لازم يتجاهل الجلسة المؤقتة دي تماماً لحد ما
  // اليوزر يخلّص تحديد كلمة السر الجديدة (ResetPasswordScreen بيستدعي
  // onDone بعدها، وهو اللي بيقفل الفلاج ده ويرجّع التوجيه العادي).
  const recoveryModeRef = useRef(isPasswordRecoveryLink());

  // بيجيب صف الـ profile (فيه role العميل/الدليفري) وبيوجّه للشاشة الصح.
  // لو مفيش بروفايل لسه (مثلاً كان محتاج تأكيد إيميل وقت التسجيل)،
  // بيدور على بيانات محفوظة مؤقتاً من AuthScreen ويعمل البروفايل دلوقتي.
  const loadProfileAndRoute = async (user) => {
    if (recoveryModeRef.current) return; // إحنا لسه في شاشة استرجاع الباسورد

    const userId = user.id;
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (recoveryModeRef.current) return; // ممكن يكون اتغيّر أثناء انتظار الطلب

    if (data && !error) {
      setProfile(data);
      setScreen(data.role === "courier" ? "courier" : "customer");
      return;
    }

    // مفيش بروفايل — نجرب نلاقي بيانات التسجيل المحفوظة مؤقتاً بنفس الإيميل
    const email = (user.email || "").toLowerCase();
    const pendingKey = `seka_pending_profile_${email}`;
    const pendingRaw = email ? localStorage.getItem(pendingKey) : null;

    if (pendingRaw) {
      try {
        const pending = JSON.parse(pendingRaw);
        const { data: created, error: createError } = await supabase
          .from("profiles")
          .insert({ id: userId, ...pending })
          .select()
          .single();
        if (recoveryModeRef.current) return;
        if (created && !createError) {
          localStorage.removeItem(pendingKey);
          setProfile(created);
          setScreen(created.role === "courier" ? "courier" : "customer");
          return;
        }
      } catch (_) {
        // تجاهل أي خطأ في قراءة/كتابة البيانات المؤقتة ونكمل على شاشة الدخول
      }
    }

    setScreen("auth");
  };

  useEffect(() => {
    // 1) هل فيه جلسة شغالة بالفعل (اليوزر مسجل دخول من قبل)؟
    // (لو إحنا جايين من رابط استرجاع باسورد، منسيبش الطلب ده يبدّل الشاشة)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (recoveryModeRef.current) return;
      if (session?.user) {
        loadProfileAndRoute(session.user);
      } else {
        setScreen("auth");
      }
    });

    // 2) الاستماع لأي تغيير في حالة تسجيل الدخول (دخول / خروج) من أي مكان
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // اليوزر دوس على رابط "استرجاع كلمة السر" اللي وصله بالإيميل —
        // نوقّفه هنا على شاشة تحديد كلمة سر جديدة بدل ما نوجهه على طول
        // لشاشة العميل/الدليفري بجلسة مؤقتة لسه ما غيّرش كلمة سره فيها
        if (event === "PASSWORD_RECOVERY") {
          recoveryModeRef.current = true;
          setScreen("reset_password");
          return;
        }
        // لسه في وضع استرجاع الباسورد ولسه ما دُسناش على "تسجيل الدخول"
        // في شاشة النجاح؟ اتجاهل أي حدث تاني (حتى SIGNED_IN) لحد ما نخلص
        if (recoveryModeRef.current) return;

        if (session?.user) {
          loadProfileAndRoute(session.user);
        } else {
          setProfile(null);
          setScreen("auth");
        }
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (screen === "loading") {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#0B1526",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#93A0B8",
          fontFamily: "Cairo, sans-serif",
        }}
      >
        بنجهزلك حسابك...
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0B1526" }}>
      {screen === "auth" && (
        <AuthScreen
          onAuthSuccess={({ user }) => user && loadProfileAndRoute(user)}
        />
      )}
      {screen === "reset_password" && (
        <ResetPasswordScreen
          onDone={async () => {
            // خلاص خلّص تحديد كلمة السر الجديدة — نقفل وضع الاسترجاع
            // ونسجّله خروج من الجلسة المؤقتة، عشان يدخل تاني بكلمة السر
            // الجديدة من شاشة تسجيل الدخول العادية (ومن غير ما أي حدث
            // قديم متأخر يحاول يوجهه لحتة تانية بعد كده)
            recoveryModeRef.current = false;
            await supabase.auth.signOut();
            setScreen("auth");
          }}
        />
      )}
      {screen === "customer" && (
        <CustomerScreen profile={profile} onLogout={handleLogout} />
      )}
      {screen === "courier" && (
        <CourierScreen profile={profile} onLogout={handleLogout} />
      )}
    </div>
  );
}
