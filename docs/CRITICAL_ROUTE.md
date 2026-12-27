# A castle built round a critical route

**Not built yet: this is the design** ([issue #94](https://github.com/edsaperia/castle/issues/94), part B). Ed, 2026-12-27: "The heist decides the critical route(s), the generator fills in the rest."

A **critical route** is the rooms and ways one of the crew uses in a heist's plan, in order. A heist asks for them (`src/heist/ask.ts`), the castle is made round them, and the castle says which it could give.

1. **Recipe:** takes the ask, or none. With none, every castle is the same as before.
2. **Topology:** each of the crew gets one of the castle's separate paths, and their stops are destination rooms on it, in order. The rest is drawn at random as before.
3. **Floor plan:** the stops are placed first on their floors, each as large and as tall as its purpose needs.
4. **Dressing:** a stop's room is furnished for its purpose, and no other room is given a purpose that is to be the only one.
5. **Answer:** the plan lists each stop and way as given, with its rooms, or not given, with the reason. What stands in the rooms is answered once they are furnished.
