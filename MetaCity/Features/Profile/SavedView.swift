import SwiftUI

/// Everything the user saved, and the collections they sorted it into.
struct SavedView: View {
    let onOpen: (SavedItem) -> Void

    @StateObject private var store = FavoritesStore.shared
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    @State private var isNamingCollection = false
    @State private var newName = ""
    /// The item to put in the collection being named, when it was started from a row.
    @State private var pendingItemId: String?

    var body: some View {
        NavigationStack {
            content
                .background(Color.metacityBackground)
                .navigationTitle("Saved")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Done") { dismiss() }
                    }
                    ToolbarItem(placement: .primaryAction) {
                        Button { startCollection() } label: { Image(systemName: "folder.badge.plus") }
                            .accessibilityLabel("New collection")
                    }
                }
                .alert("New collection", isPresented: $isNamingCollection) {
                    TextField("Name", text: $newName)
                    Button("Create") { store.createCollection(named: newName, adding: pendingItemId) }
                    Button("Cancel", role: .cancel) {}
                }
        }
        .tint(Color.metacityPrimary)
    }

    @ViewBuilder
    private var content: some View {
        let saved = store.saved()
        if saved.items.isEmpty && saved.unavailable.isEmpty && store.collections.isEmpty {
            EmptyStateView(
                systemImage: "bookmark",
                title: "Nothing saved yet",
                message: "Tap the bookmark on a place, a point of interest, an activity or a district to keep it here."
            )
            .frame(maxHeight: .infinity)
        } else {
            List {
                if query.isEmpty && !store.collections.isEmpty {
                    collectionsSection
                }

                let matches = saved.items.filter(matchesQuery)
                ForEach(SavedItem.Kind.allCases, id: \.self) { kind in
                    let rows = matches.filter { $0.kind == kind }
                    if !rows.isEmpty {
                        Section(kind.title) {
                            ForEach(rows) { item in
                                SavedRow(item: item, store: store, onOpen: open,
                                         onNewCollection: { startCollection(adding: item.id) })
                                    .swipeActions {
                                        Button("Remove", role: .destructive) { store.remove(item.kind, item.itemId) }
                                    }
                            }
                        }
                    }
                }

                if !query.isEmpty && matches.isEmpty {
                    Text("Nothing saved matches “\(query)”.")
                        .foregroundStyle(Color.metacityTextSecondary)
                        .listRowBackground(Color.metacitySurface)
                }

                if query.isEmpty && !saved.unavailable.isEmpty {
                    Section {
                        Button("Remove \(saved.unavailable.count) unavailable", role: .destructive) {
                            saved.unavailable.forEach { store.remove($0.kind, $0.itemId) }
                        }
                        .listRowBackground(Color.metacitySurface)
                    } footer: {
                        Text("These were saved from a source that no longer lists them.")
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .searchable(text: $query, prompt: "Search saved")
        }
    }

    private var collectionsSection: some View {
        Section("Collections") {
            ForEach(store.collections) { collection in
                NavigationLink {
                    CollectionView(collectionId: collection.id, onOpen: open)
                } label: {
                    HStack {
                        Label(collection.name, systemImage: "folder.fill")
                        Spacer()
                        Text("\(collection.itemIds.count)")
                            .foregroundStyle(Color.metacityTextSecondary)
                    }
                }
                .listRowBackground(Color.metacitySurface)
                .swipeActions {
                    Button("Delete", role: .destructive) { store.deleteCollection(collection.id) }
                }
            }
        }
    }

    private func matchesQuery(_ item: SavedItem) -> Bool {
        let key = query.searchKey
        return key.isEmpty || "\(item.name) \(item.subtitle)".searchKey.contains(key)
    }

    private func startCollection(adding itemId: String? = nil) {
        pendingItemId = itemId
        newName = ""
        isNamingCollection = true
    }

    private func open(_ item: SavedItem) {
        dismiss()
        onOpen(item)
    }
}

/// One saved item: tap to open it, or use the folder button to sort it into collections.
private struct SavedRow: View {
    let item: SavedItem
    @ObservedObject var store: FavoritesStore
    let onOpen: (SavedItem) -> Void
    var onNewCollection: (() -> Void)? = nil

    var body: some View {
        HStack(spacing: Spacing.md) {
            Button { onOpen(item) } label: {
                HStack(spacing: Spacing.md) {
                    Image(systemName: item.kind.icon)
                        .foregroundStyle(Color.metacityPrimary)
                        .frame(width: 26)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.name)
                            .font(.metacityBody)
                            .foregroundStyle(Color.metacityTextPrimary)
                        Text(item.subtitle)
                            .font(.metacityCaption)
                            .foregroundStyle(Color.metacityTextSecondary)
                    }
                    Spacer(minLength: 0)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            Menu {
                ForEach(store.collections) { collection in
                    Button {
                        store.toggle(item.id, inCollection: collection.id)
                    } label: {
                        Label(collection.name, systemImage: collection.itemIds.contains(item.id) ? "checkmark" : "folder")
                    }
                }
                if let onNewCollection {
                    Button(action: onNewCollection) { Label("New collection…", systemImage: "folder.badge.plus") }
                }
            } label: {
                Image(systemName: "folder")
                    .foregroundStyle(Color.metacityTextSecondary)
                    .frame(width: 32, height: 32)
            }
            .accessibilityLabel("Collections for \(item.name)")
        }
        .listRowBackground(Color.metacitySurface)
    }
}

/// The items of one collection.
private struct CollectionView: View {
    let collectionId: UUID
    let onOpen: (SavedItem) -> Void

    @StateObject private var store = FavoritesStore.shared

    var body: some View {
        let collection = store.collections.first { $0.id == collectionId }
        let byId = Dictionary(uniqueKeysWithValues: store.saved().items.map { ($0.id, $0) })
        let items = (collection?.itemIds ?? []).compactMap { byId[$0] }

        Group {
            if items.isEmpty {
                EmptyStateView(
                    systemImage: "folder",
                    title: "This collection is empty",
                    message: "Use the folder button next to a saved item to add it here."
                )
                .frame(maxHeight: .infinity)
            } else {
                List {
                    ForEach(items) { item in
                        SavedRow(item: item, store: store, onOpen: onOpen)
                        .swipeActions {
                            Button("Remove", role: .destructive) { store.toggle(item.id, inCollection: collectionId) }
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            }
        }
        .background(Color.metacityBackground)
        .navigationTitle(collection?.name ?? "Collection")
    }
}
