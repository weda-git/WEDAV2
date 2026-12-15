# Weda · Arquitectura de datos · Fase 2 — Diagrama entidad-relación (detalle de cardinalidades)

> **Desde 2026-11-05 (OPS-08, D-07):** donde este documento dice SQLite, la base es PostgreSQL de Supabase. Las cuentas usan Supabase Auth y los archivos, Supabase Storage. `01-current-state.md` se borró el 2026-12-15 por desactualizado (sigue en el historial de git).

Fecha: 2026-10-30. Generado a partir del mismo catálogo que `04-data-dictionary.md`; no editar a mano (la fuente es el catálogo, ver `02-domain-model.md`). El archivo `03b-entity-relationship-detail.mmd` contiene exactamente este diagrama.

Todas las relaciones del modelo, incluidas las de los ejes, con cardinalidad en notación *crow's foot*: `||--o{` uno a muchos · `||--|{` uno a uno o más · `||--o|` uno a cero o uno · `||--||` uno a uno · `}o--o|` muchos a cero o uno · `}o--||` muchos a uno. Sin columnas: eso es la Fase 5. Es ancho: abrilo en una pestaña aparte o usá el archivo `.mmd` en un editor de Mermaid.

```mermaid
%% Weda · Fase 2 · Diagrama entidad-relación conceptual (sin columnas)
%% Notación: ||--o{ = uno a muchos · ||--|{ = uno a uno o más · ||--o| = uno a cero o uno · ||--|| = uno a uno · }o--o| = muchos a cero o uno · }o--|| = muchos a uno.
%% Las relaciones se agrupan por dominio del lado de la entidad de origen. Generado a partir del catálogo; no editar a mano.
erDiagram
  %% ── Identidad y acceso ──
  User ||--o{ AuthIdentity : "se autentica con"
  User ||--o{ Session : "abre"
  User ||--o{ AuthToken : "recibe"
  User ||--o{ MfaFactor : "protege con"
  User ||--o{ WeddingMember : "participa como"
  User ||--o{ IdentityLink : "queda vinculado en"
  User ||--o{ NotificationPreference : "prefiere"
  User ||--o{ TermsAcceptance : "acepta"
  User ||--o{ DeletionRequest : "solicita"
  User ||--o| StaffRole : "es personal de Weda"
  User ||--o{ VendorMember : "participa en"
  %% ── Casamientos y membresías ──
  Wedding ||--|{ WeddingMember : "es administrado por"
  Wedding ||--o{ MemberInvite : "invita colaboradores"
  Wedding ||--o{ EventMoment : "tiene momentos"
  Wedding ||--|| Microsite : "tiene un sitio"
  Wedding ||--o| Publication : "publica"
  Wedding ||--o{ PublicAddress : "se encuentra en"
  Wedding ||--o{ CustomDomain : "usa dominio propio"
  Wedding ||--o{ MediaAsset : "posee archivos"
  Wedding ||--o{ Gift : "lista"
  Wedding ||--o{ PayoutMethod : "recibe por"
  Wedding ||--o{ Contribution : "recibe"
  Wedding ||--o{ Invitation : "invita"
  Wedding ||--|| RsvpSettings : "se confirma según"
  Wedding ||--o{ SeatingTable : "organiza"
  Wedding ||--o{ GuestImport : "importa"
  EventMoment ||--o{ EventInvitee : "convoca"
  Wedding ||--o{ Subscription : "contrata"
  Wedding ||--o{ Order : "compra"
  Wedding ||--o{ ReferralCode : "refiere con"
  Wedding ||--o{ DataExportJob : "exporta"
  Wedding ||--o{ Inquiry : "consulta"
  Wedding ||--o{ Review : "escribe"
  Wedding ||--|| GiftSettings : "configura regalos"
  Wedding ||--o{ OwnershipTransfer : "transfiere la propiedad"
  OwnershipTransfer }o--|| WeddingMember : "de (propietario saliente)"
  OwnershipTransfer }o--|| WeddingMember : "a (propietario entrante)"
  Wedding ||--o{ PayoutMethodChange : "cambia el destino"
  WeddingMember ||--o{ PayoutMethodChange : "solicita"
  %% ── Micrositio y publicación ──
  Microsite ||--o{ MicrositeBlock : "se compone de"
  MicrositeBlock ||--o{ GalleryItem : "contiene fotos"
  GalleryItem }o--|| MediaAsset : "usa el archivo"
  Microsite }o--o| MediaAsset : "portada"
  Microsite }o--o| Theme : "usa el tema"
  Microsite ||--o{ MicrositeRevision : "congela al publicar"
  Publication }o--o| MicrositeRevision : "muestra la vigente"
  %% ── Regalos y aportes ──
  GiftCollection ||--o{ GiftCatalogItem : "agrupa"
  Gift }o--o| GiftCatalogItem : "se origina en"
  Gift }o--o| MediaAsset : "imagen"
  Contribution ||--|{ ContributionItem : "incluye"
  ContributionItem }o--o| Gift : "regala (si es un regalo)"
  Contribution }o--|| PayoutMethod : "informa el destino"
  Contribution ||--o{ ContributionEvent : "tiene historial"
  Contribution ||--o{ PaymentProof : "se acompaña con"
  PaymentProof }o--|| MediaAsset : "archivo privado"
  Contribution ||--o{ GiftTransaction : "se concreta en"
  Contribution ||--o{ PaymentIntent : "intenta pagar con"
  PaymentIntent ||--o{ GiftTransaction : "origina"
  GiftTransaction }o--o| ProviderEvent : "confirmada por"
  Contribution }o--o| Invitation : "viene del enlace de"
  PayoutMethodChange }o--o| PayoutMethod : "crea la versión"
  PayoutMethodChange }o--o| PayoutMethod : "reemplaza a"
  PayoutMethodChange }o--o| OutboundMessage : "se notifica con"
  GiftTransaction }o--o| GiftTransaction : "corrige o revierte a"
  GiftTransaction }o--o| PaymentProof : "respaldada por"
  %% ── Invitados y RSVP ──
  Invitation ||--|{ Guest : "agrupa a"
  Invitation ||--o{ InvitationAccess : "se accede con"
  Invitation ||--o{ InvitationDelivery : "se envía por"
  InvitationDelivery }o--o| OutboundMessage : "usa"
  Guest ||--o| RsvpResponse : "responde"
  RsvpResponse ||--o{ RsvpResponseEvent : "tiene historial"
  RsvpResponse }o--o| InvitationAccess : "respondida con"
  Guest }o--o| SeatingTable : "se sienta en"
  Guest ||--o{ EventInvitee : "es convocado a"
  %% ── Planes y facturación Weda ──
  Plan ||--o{ PlanPrice : "tiene precios"
  Plan ||--o{ PlanFeature : "incluye"
  Feature ||--o{ PlanFeature : "se concede en"
  Subscription }o--|| Plan : "de"
  Subscription }o--o| Order : "originada en"
  Order ||--|{ OrderLine : "detalla"
  OrderLine }o--o| PlanPrice : "aplica el precio"
  Order ||--o{ Payment : "se paga con"
  Payment }o--o| ProviderEvent : "confirmado por"
  Coupon ||--o{ CouponRedemption : "se canjea"
  CouponRedemption }o--|| Order : "en"
  Order ||--o{ Invoice : "se factura en"
  Payment ||--o{ Refund : "se devuelve con"
  Subscription }o--o| Subscription : "reemplaza a (mejora)"
  %% ── Adquisición y marketing ──
  Visitor ||--o{ VisitSession : "genera"
  Campaign ||--o{ VisitSession : "origina"
  Campaign ||--o{ CampaignSpend : "gasta"
  Visitor ||--o{ IdentityLink : "se identifica en"
  Lead ||--o{ IdentityLink : "queda vinculado en"
  Lead }o--o| VisitSession : "capturado en"
  %% ── Analítica de producto ──
  ProductEvent }o--o| VisitSession : "ocurre en"
  %% ── Mensajería ──
  OutboundMessage ||--o{ MessageDeliveryEvent : "recibe estados"
  %% ── Privacidad y consentimiento ──
  TermsAcceptance }o--o| Order : "condiciona la confirmación de"
  TermsAcceptance }o--o| Wedding : "refiere a"
  CommunicationConsent }o--o| Wedding : "origen"
  %% ── Plataforma y auditoría ──
  AuditLog }o--o| Wedding : "afecta a"
  AuditLog }o--o| User : "realizada por"
  %% ── Marketplace (futuro) ──
  Vendor ||--o{ VendorMember : "tiene"
  Vendor ||--o| VendorProfile : "publica"
  Vendor ||--o{ VendorService : "ofrece"
  Vendor ||--o{ Inquiry : "recibe"
  Vendor ||--o{ Review : "recibe"
  Review ||--o{ ModerationCase : "se modera en"
  Vendor ||--o{ AdCampaign : "contrata"
```
