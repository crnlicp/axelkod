import { suite; test; expect } "mo:test";
import About "../src/lib/About";
import Types "../src/types";

let lang : Types.AboutLang = { title = " Om oss "; intro = "Kort."; body = "Text\r\n\r\nMer." };

func isErr<T>(r : { #ok : T; #err : Types.Error }, field : Text) : Bool {
  switch (r) { case (#err(#invalid(f))) { f == field }; case (_) { false } };
};

suite("About", func() {
  test("content is cleaned", func() {
    switch (About.content({ sv = lang; en = lang })) {
      case (#ok(c)) { expect.text(c.sv.title).equal("Om oss"); expect.text(c.en.body).equal("Text\n\nMer.") };
      case (#err(_)) { assert false };
    };
  });
  test("invalid fields are named", func() {
    assert isErr(About.content({ sv = { lang with title = " " }; en = lang }), "about.sv.title");
    assert isErr(About.content({ sv = lang; en = { lang with body = "" } }), "about.en.body");
  });
});
