# Reserve holdout freeze

[reserve.json](reserve.json) was frozen on 2026-12-02 at 00:53:51 UTC, before any reserve run through SmartFitness. Its SHA-256 is `97a0395a966dd7e79a6811d06d3a7c8b55229677c3a1feff026064d98e47e40c`.

The reserve has 20 human-recorded clips, with three positive clips and one zero-rep control per exercise. Primary performer identifiers and original recording hashes are disjoint from development and the first holdout. The exact-count, one-to-one event matching, and 650 ms tolerance rules in [the corpus documentation](corpus.md) apply unchanged. The reserve also includes a deliberate temporary full-frame blackout during an exercise pause to test count preservation and tracking recovery. The rest of that clip is an original human recording.

The manifest carries original URLs, licenses, attribution, excerpt boundaries, any crop, and source and encoded file hashes. Sources include Mendeley Data under CC BY 4.0, DVIDS public-domain footage, and individual videos under the Pexels License or the Mixkit Stock Video Free License. Stock footage is used for local evaluation and retained in the Git-ignored media directories. Use each source's own download link for fresh copies. [Mendeley dataset](https://doi.org/10.17632/kgbb3yn47p.1) · [Pexels license](https://www.pexels.com/license/) · [Mixkit licenses](https://mixkit.co/license/) · [DVIDS terms](https://www.dvidshub.net/about/copyright)

The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.

All 20 originals and encoded files matched their manifest hashes. All 20 encodes decoded completely, segment labels lay within their clips, and the blackout matched its annotated interval to within one video frame. Both existing manifests retained their hashes during reserve generation and verification. These checks used the files and their annotations, with reserve scoring deferred to formal evaluation.
