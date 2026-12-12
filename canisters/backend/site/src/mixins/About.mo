// The about-us page: a public read of the published copy and admin draft editing
// (Publish copies the draft, see Settings.markSeoPublished).
import Result "mo:core/Result";
import Time "mo:core/Time";
import AboutLib "../lib/About";
import Auth "../lib/Auth";
import Types "../types";

mixin (admins : Types.Admins, config : Types.Config, about : Types.AboutState) {
  /// The published page, as baked into the site.
  public query func getAbout() : async Types.AboutContent {
    about.published;
  };

  public shared query ({ caller }) func adminGetAbout() : async Result.Result<Types.AboutContent, Types.Error> {
    if (not Auth.isAdmin(admins, caller)) return #err(#notAuthorized);
    #ok(about.draft);
  };

  public shared ({ caller }) func setAbout(c : Types.AboutContent) : async Result.Result<Types.AboutContent, Types.Error> {
    if (not Auth.isAdmin(admins, caller)) return #err(#notAuthorized);
    AboutLib.content(c).mapOk(func clean {
      about.draft := clean;
      // Shows the admin that a Publish is due.
      config.seoUpdatedAt := Time.now();
      clean;
    });
  };
};
